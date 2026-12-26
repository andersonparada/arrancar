import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  AutorizacionDesactualizada,
  AutorizadorConContrasenaPuesta,
} from '../../../dominio/embargos/errores-de-embargo.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { AutorizacionDeEmbargo } from '../../puertos/puertos-de-embargos.js';
import { aplicarAutorizacion } from './aplicar-autorizacion.js';
import { publicarElTraslado } from './eventos-de-traslados.js';
import {
  exigirPermisosDeEmbargos,
  RECURSO_DE_AUTORIZACIONES,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';
import { revisarLiberacion, type Revision } from './revisar-liberacion.js';
import { revisarReasignacion } from './revisar-reasignacion.js';

export type DecisionDeAutorizacion = 'autorizada' | 'rechazada' | 'retirada';

/** Las solicitudes cuya autorización puede llevar la casilla. */
const CON_CASILLA: readonly string[] = ['liberar', 'reasignar', 'terminar_por_error', 'cambiar_entrega'];

const ACCION = { autorizada: 'autorizar', rechazada: 'descartar', retirada: 'anular' } as const;

type Datos = {
  autorizacionId: string;
  estado: DecisionDeAutorizacion;
  motivo?: string | null | undefined;
  /** La casilla de quien autoriza: revisó la resolución o el oficio. */
  revisoElDocumento?: boolean | undefined;
  /** En una liberación o un traslado, el resumen de lo que vio. */
  huellaDeLoRevisado?: string | undefined;
  vista: VistaDeDescuentos;
};

/** La bandeja: autorizar, rechazar o retirar una solicitud pendiente. */
export class ResolverAutorizacion {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * La base exige que quien autoriza o rechaza no sea quien pidió ni quien registró la resolución, y que solo retire
   * quien pidió. Al autorizar una devolución se mide otra vez lo devolvible; lo que cambia datos se aplica en la misma transacción.
   * @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado, AutorizacionDesactualizada o CambioProtegido.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEmbargos(datos.vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.resolver(operador, datos));
  }

  private async resolver(
    operador: Operador,
    { autorizacionId, estado, motivo, revisoElDocumento, huellaDeLoRevisado }: Datos,
  ): Promise<AutorizacionDeEmbargo> {
    const { autorizaciones, auditoria } = this.dependencias;
    const antes = await this.bloqueada(autorizacionId);
    if (estado === 'autorizada') {
      await this.revisarAntesDeAutorizar(operador, { autorizacion: antes, huella: huellaDeLoRevisado });
    }
    const escrito = motivoValido(motivo);
    const marcada = estado === 'autorizada' && revisoElDocumento === true && CON_CASILLA.includes(antes.tipo);
    await autorizaciones.resolver(autorizacionId, { estado, motivo: escrito, documentoRevisado: marcada || null });
    if (estado === 'autorizada') {
      await aplicarAutorizacion(this.dependencias, { operador, autorizacion: antes, motivo: antes.motivo });
      await publicarElTraslado(this.dependencias, operador, antes);
    }
    await auditoria.registrar({
      recurso: RECURSO_DE_AUTORIZACIONES,
      registroId: autorizacionId,
      accion: ACCION[estado],
      anterior: antes,
      ...(escrito ? { motivo: escrito } : {}),
    });
    return (await autorizaciones.obtener(autorizacionId))!;
  }

  /** La solicitud leída ya con el candado de las retenciones de su orden. @throws RecursoNoEncontrado */
  private async bloqueada(autorizacionId: string): Promise<AutorizacionDeEmbargo> {
    const { autorizaciones, devoluciones, reglas } = this.dependencias;
    const vista = await autorizaciones.obtener(autorizacionId);
    if (!vista) throw new RecursoNoEncontrado('La solicitud');
    // Una reasignación toca dos órdenes: se bloquean juntas.
    if (vista.ordenDestinoId) await reglas.bloquear(vista.descuentoId, vista.ordenDestinoId);
    else await devoluciones.bloquear(vista.descuentoId);
    return (await autorizaciones.obtener(autorizacionId))!;
  }

  /** Con la contraseña que le puso otro no hace de segunda persona; rechazar y retirar, sí. */
  private async revisarAntesDeAutorizar(operador: Operador, revision: Revision): Promise<void> {
    const origen = await this.dependencias.contrasenas.origenDe(operador.usuarioId);
    if (origen === 'puesta_por_otro') throw new AutorizadorConContrasenaPuesta();
    const { tipo, estado } = revision.autorizacion;
    if (tipo === 'liberar' && estado === 'solicitada') {
      return revisarLiberacion(this.dependencias, operador, revision);
    }
    if (tipo === 'reasignar' && estado === 'solicitada') {
      return revisarReasignacion(this.dependencias, operador, revision);
    }
    await this.medirOtraVez(revision.autorizacion);
  }

  private async medirOtraVez({ tipo, descuentoId, monto, estado }: AutorizacionDeEmbargo): Promise<void> {
    if (tipo !== 'devolver' || estado !== 'solicitada') return;
    const { devoluciones } = this.dependencias;
    const autorizadas = await devoluciones.autorizadas(descuentoId);
    const comprometido = autorizadas.reduce((suma, autorizada) => suma + autorizada.disponibleCentavos, 0);
    const maximo = (await devoluciones.devolvible(descuentoId)) - comprometido;
    if (aCentavos(monto ?? '0') > maximo) throw new AutorizacionDesactualizada();
  }
}
