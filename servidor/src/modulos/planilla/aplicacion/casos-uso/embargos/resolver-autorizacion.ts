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
import {
  exigirPermisosDeEmbargos,
  RECURSO_DE_AUTORIZACIONES,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';

export type DecisionDeAutorizacion = 'autorizada' | 'rechazada' | 'retirada';

/** Las solicitudes cuya autorización puede llevar la casilla. */
const CON_CASILLA: readonly string[] = ['liberar', 'terminar_por_error', 'cambiar_entrega'];

const ACCION = { autorizada: 'autorizar', rechazada: 'descartar', retirada: 'anular' } as const;

type Datos = {
  autorizacionId: string;
  estado: DecisionDeAutorizacion;
  motivo?: string | null | undefined;
  /** La casilla de quien autoriza: revisó la resolución o el oficio. */
  revisoElDocumento?: boolean | undefined;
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
    { autorizacionId, estado, motivo, revisoElDocumento }: Datos,
  ): Promise<AutorizacionDeEmbargo> {
    const { autorizaciones, devoluciones, auditoria } = this.dependencias;
    const vista = await autorizaciones.obtener(autorizacionId);
    if (!vista) throw new RecursoNoEncontrado('La solicitud');
    await devoluciones.bloquear(vista.descuentoId);
    const antes = (await autorizaciones.obtener(autorizacionId))!;
    if (estado === 'autorizada') await this.revisarAntesDeAutorizar(operador, antes);
    const escrito = motivoValido(motivo);
    const marcada = estado === 'autorizada' && revisoElDocumento === true && CON_CASILLA.includes(antes.tipo);
    await autorizaciones.resolver(autorizacionId, { estado, motivo: escrito, documentoRevisado: marcada || null });
    if (estado === 'autorizada') {
      await aplicarAutorizacion(this.dependencias, { operador, autorizacion: antes, motivo: antes.motivo });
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

  /** Con la contraseña que le puso otro no hace de segunda persona; rechazar y retirar, sí. */
  private async revisarAntesDeAutorizar({ usuarioId }: Operador, autorizacion: AutorizacionDeEmbargo): Promise<void> {
    const origen = await this.dependencias.contrasenas.origenDe(usuarioId);
    if (origen === 'puesta_por_otro') throw new AutorizadorConContrasenaPuesta();
    await this.medirOtraVez(autorizacion);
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
