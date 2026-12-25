import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DeclaracionDeIgss } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import { PagoDeDeclaracionAnulado } from '../../../dominio/declaraciones/eventos-de-declaracion.js';
import { exigirAnulable } from '../../../dominio/declaraciones/reglas-de-declaracion.js';
import { exigirMotivoDePago } from '../../../dominio/pagos/reglas-de-pago.js';
import type { DeclaracionDto } from '../../dto/declaracion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { exigirMontosParaPagar, fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import { RECURSO_DE_DECLARACIONES, type DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';
import { declaracionParaActuar } from './alcance-de-declaraciones.js';
import { ajusteAnulado } from './eventos-del-ajuste.js';
import { datosDelEventoDeDeclaracion } from './pagar-declaracion.js';
import { fichaDeLaDeclaracion, fichaDeLaDeclaracionPorId } from './ficha-de-la-declaracion.js';

export interface SolicitudDeAnulacionDeDeclaracion {
  motivo: string;
  /** `AAAA-MM-DD`: la fecha contable de la anulación; hoy si falta. */
  fecha?: string | null;
}

/**
 * Anula una declaración (preparada, presentada o pagada) con su motivo: el mes queda libre y puede prepararse otra vez.
 * Si ya estaba pagada, ordena a Bancos anular su nota de débito (si Bancos lo rechaza, nada cambia) y publica
 * `planilla.pago_de_declaracion_anulado` con la fecha contable de la reversa. Audita `anular` con la declaración como
 * estaba.
 */
export class AnularDeclaracion {
  constructor(private readonly dependencias: DependenciasDeDeclaraciones) {}

  /**
   * @throws MontosSinPermiso, MotivoDePagoInvalido, RecursoNoEncontrado, DeclaracionEnOtroEstado, FechaDePagoInvalida,
   *   PeriodoContableCerrado y lo que rechace Bancos.
   */
  ejecutar(
    operador: Operador,
    datos: { declaracionId: string; solicitud: SolicitudDeAnulacionDeDeclaracion; vista: VistaDeMontos },
  ): Promise<DeclaracionDto> {
    exigirMontosParaPagar(datos.vista);
    const motivo = exigirMotivoDePago(datos.solicitud.motivo);
    const { unidadDeTrabajo, declaraciones, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const declaracion = await declaracionParaActuar(this.dependencias, operador, datos.declaracionId);
      exigirAnulable(declaracion);
      const fecha = await fechaDeOperacion(this.dependencias, operador, datos.solicitud.fecha);
      const antes = await fichaDeLaDeclaracion(this.dependencias, declaracion, { vista: datos.vista });
      const contable = await this.anularEnBancos(operador, { declaracion, motivo, fecha });
      await declaraciones.anular(declaracion.id, { fecha: contable, motivo });
      await auditoria.registrar({
        recurso: RECURSO_DE_DECLARACIONES,
        registroId: declaracion.id,
        accion: 'anular',
        anterior: antes,
        motivo,
      });
      await this.publicar(operador, declaracion, contable);
      return fichaDeLaDeclaracionPorId(this.dependencias, declaracion.id, { vista: datos.vista });
    });
  }

  /** Si la declaración estaba pagada, anula la nota en Bancos y devuelve la fecha contable (la del inverso si lo hubo). */
  private async anularEnBancos(
    operador: Operador,
    datos: { declaracion: DeclaracionDeIgss; motivo: string; fecha: string },
  ): Promise<string> {
    const { declaracion, motivo, fecha } = datos;
    if (declaracion.pagoMovimientoId === null) return fecha;
    const hecha = await this.dependencias.bancos.anularMovimiento(operador, {
      documentoId: declaracion.id,
      movimientoId: declaracion.pagoMovimientoId,
      motivo: `Anulado desde Planilla: ${motivo}`,
      fecha,
    });
    return hecha.fechaDelInverso ?? fecha;
  }

  /** Lo contable que se reversa: el ajuste a la cuota mínima y, si estaba pagada, su pago. */
  private async publicar(operador: Operador, declaracion: DeclaracionDeIgss, fecha: string): Promise<void> {
    if (declaracion.ajusteCentavos > 0) {
      await this.dependencias.eventos.publicar([ajusteAnulado(operador, declaracion, fecha)]);
    }
    if (declaracion.pagoMovimientoId === null || declaracion.fechaDePago === null) return;
    const recargosCentavos = declaracion.recargosPagadosCentavos ?? declaracion.recargosCentavos;
    const pago = { movimientoId: declaracion.pagoMovimientoId, fecha: declaracion.fechaDePago, recargosCentavos };
    await this.dependencias.eventos.publicar([
      new PagoDeDeclaracionAnulado({
        ...(await datosDelEventoDeDeclaracion(this.dependencias, { operador, declaracion, pago })),
        fechaDeAnulacion: fecha,
      }),
    ]);
  }
}
