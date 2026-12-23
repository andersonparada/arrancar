import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CondonacionGuardada } from '../../../dominio/condonacion.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import { CondonacionNoAnulable, DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import { CondonacionAnuladaEnPlanilla } from '../../../dominio/eventos-de-descuento.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { esVisible, proyectarDescuento, type DescuentoDto, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import {
  descuentoBloqueado,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';
import { CondonarSinPermiso } from './errores-de-anticipos.js';
import { dejarRastroDelConflicto } from './rastro-del-conflicto.js';
import type { DependenciasDeCondonacion } from './registrar-condonacion.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';

export type DependenciasDeAnularCondonacion = DependenciasDeDescuentos &
  DependenciasDeCondonacion & { politicas: Pick<PoliticasDeAnticipos, 'separacionDeFunciones'> };

type Datos = { descuentoId: string; condonacionId: string; motivo: string; vista: VistaDeDescuentos };

const IMPUGNABLE: AvisoDePago = {
  codigo: 'cobrar_lo_perdonado_se_puede_impugnar',
  detalle: 'Cobrar algo que ya se perdonó por escrito se puede impugnar. Anule solo si la condonación fue un error',
};

const REVERSAR_A_MANO: AvisoDePago = {
  codigo: 'reversar_partida_manual',
  detalle: 'Si su contador hizo una partida a mano por esta condonación, hay que reversarla',
};

export class AnularCondonacion {
  constructor(private readonly dependencias: DependenciasDeAnularCondonacion) {}

  /**
   * Anula una condonación registrada por error (§37.20): retira su par de novedades, reabre la deuda (o le devuelve el
   * monto que se le bajó) y queda en la auditoría como `anular` del descuento. No lleva partida del ingreso; la que
   * esperaba al contador se da por resuelta. Ninguna otra acción reabre un cierre por condonación.
   * @throws MontosSinPermiso, CondonarSinPermiso, RecursoNoEncontrado, DescuentoInvalido, CondonacionNoAnulable o, desde
   *   la base, `condonacion_tomada`, `condonacion_con_finiquito` y `condonacion_con_otra_posterior`.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEscritura(datos.vista, false);
    if (!datos.vista.condonarAnticipos) throw new CondonarSinPermiso();
    const motivo = motivoValido(datos.motivo);
    if (motivo === null) throw new DescuentoInvalido('Escriba el motivo (de 10 a 300 caracteres).');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.anular(operador, { ...datos, motivo }));
  }

  private async anular(operador: Operador, datos: Datos) {
    const { descuentos, consultas, condonaciones, reloj, auditoria } = this.dependencias;
    const { descuentoId, condonacionId, motivo, vista } = datos;
    const descuento = await descuentoBloqueado(descuentos, descuentoId);
    const antes = await consultas.obtener(descuentoId);
    if (!esVisible(antes, vista)) throw new RecursoNoEncontrado('El descuento');
    const condonacion = await condonaciones.bloquear(descuentoId, condonacionId);
    if (!condonacion) throw new RecursoNoEncontrado('La condonación');
    const separacion = await this.avisoDeSeparacion(operador, condonacion);
    await condonaciones.anular(condonacionId, { fecha: await reloj.hoy(operador), motivo });
    await this.retirarElPar(condonacion);
    await this.reabrir(descuento, condonacion);
    await auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: descuentoId,
      accion: 'anular',
      anterior: { ...antes, condonacion },
      motivo,
    });
    await dejarRastroDelConflicto(auditoria, { operador, descuentoId, motivo, advertencias: separacion });
    const avisos = await this.informar(operador, { antes, condonacion });
    const advertencias = [...separacion, ...avisos, IMPUGNABLE];
    return { ...proyectarDescuento(await consultas.obtener(descuentoId), vista), advertencias };
  }

  /** Quien condonó no anula, si la empresa bloquea; si solo avisa, queda el aviso. */
  private async avisoDeSeparacion(operador: Operador, condonacion: CondonacionGuardada): Promise<AvisoDePago[]> {
    if (condonacion.estado !== 'vigente') {
      throw new CondonacionNoAnulable('condonacion_ya_anulada', 'La condonación ya está anulada.');
    }
    if (condonacion.registradaPor !== operador.usuarioId) return [];
    if ((await this.dependencias.politicas.separacionDeFunciones(operador)) === 'bloquear') {
      throw new CondonacionNoAnulable('quien_condono_no_anula', 'Quien condonó no puede anular la condonación.');
    }
    return [{ codigo: 'anula_quien_condono', detalle: 'Usted condonó este saldo y también anula la condonación' }];
  }

  /** @throws CondonacionNoAnulable si una de las dos novedades queda fuera del alcance de quien anula. */
  private async retirarElPar({ id, novedadId }: CondonacionGuardada): Promise<void> {
    if (novedadId === null) return;
    if ((await this.dependencias.novedadesDeDescuentos.retirarDelDocumento(id)) === 2) return;
    throw new CondonacionNoAnulable(
      'condonacion_fuera_de_alcance',
      'No ve las dos novedades de esta condonación: pida a quien vea toda la localidad y el grupo que la anule.',
    );
  }

  private async reabrir(descuento: DescuentoProgramado, condonacion: CondonacionGuardada): Promise<void> {
    descuento.reabrirPorCondonacionAnulada(condonacion);
    await this.dependencias.descuentos.guardar(descuento);
  }

  /** Solo la que esperaba al contador se informa a Contabilidad. @returns su aviso. */
  private async informar(
    operador: Operador,
    datos: { antes: DescuentoDto; condonacion: CondonacionGuardada },
  ): Promise<AvisoDePago[]> {
    const { antes, condonacion } = datos;
    const enLaPlanilla = condonacion.tratamiento === 'ingreso_afecto_en_planilla' && condonacion.montoCentavos !== null;
    if (enLaPlanilla) return [];
    const terceroId = await this.dependencias.consultas.terceroDelTrabajador(antes.trabajadorId);
    if (terceroId === null) throw new RecursoNoEncontrado('El trabajador');
    await this.dependencias.eventos.publicar([
      new CondonacionAnuladaEnPlanilla({
        empresaId: operador.empresaId,
        descuentoId: antes.id,
        condonacionId: condonacion.id,
        terceroId,
        fecha: await this.dependencias.reloj.hoy(operador),
      }),
    ]);
    return [REVERSAR_A_MANO];
  }
}
