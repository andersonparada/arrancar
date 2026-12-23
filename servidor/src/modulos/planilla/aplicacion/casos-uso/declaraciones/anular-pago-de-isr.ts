import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PagoDeIsrRetenido } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import { PagoDeIsrAnulado } from '../../../dominio/declaraciones/eventos-de-declaracion.js';
import { PagoDeIsrYaAnulado } from '../../../dominio/declaraciones/errores-de-declaracion.js';
import { exigirMotivoDePago } from '../../../dominio/pagos/reglas-de-pago.js';
import { proyectarPagoDeIsr, type PagoDeIsrDto } from '../../dto/declaracion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { exigirMontosParaPagar, fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import { RECURSO_DE_ISR, type DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';
import { exigirAlcanceDeDeclaracion } from './alcance-de-declaraciones.js';
import { datosDelEventoDeIsr } from './isr-retenido.js';

/**
 * Anula el pago del ISR retenido de un mes con su motivo: ordena a Bancos anular la nota (si lo rechaza, nada cambia) y
 * el mes queda sin pago. Audita `anular` y publica `planilla.pago_de_isr_anulado` con la fecha contable de la reversa.
 */
export class AnularPagoDeIsr {
  constructor(private readonly dependencias: DependenciasDeDeclaraciones) {}

  /**
   * @throws MontosSinPermiso, MotivoDePagoInvalido, RecursoNoEncontrado, PagoDeIsrYaAnulado, FechaDePagoInvalida,
   *   PeriodoContableCerrado y lo que rechace Bancos.
   */
  ejecutar(
    operador: Operador,
    datos: { pagoId: string; solicitud: { motivo: string; fecha?: string | null }; vista: VistaDeMontos },
  ): Promise<PagoDeIsrDto> {
    exigirMontosParaPagar(datos.vista);
    const motivo = exigirMotivoDePago(datos.solicitud.motivo);
    const { unidadDeTrabajo, pagosDeIsr } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirAlcanceDeDeclaracion(this.dependencias, operador);
      const pago = await pagosDeIsr.bloquear(datos.pagoId);
      if (!pago) throw new RecursoNoEncontrado('El pago del ISR retenido');
      if (pago.estado === 'anulado') throw new PagoDeIsrYaAnulado();
      const fecha = await fechaDeOperacion(this.dependencias, operador, datos.solicitud.fecha);
      await this.anular(operador, { pago, motivo, fecha });
      return proyectarPagoDeIsr((await pagosDeIsr.buscar(pago.id))!, datos);
    });
  }

  /** Anula la nota en Bancos, el pago en Planilla y deja la auditoría y el evento con la fecha contable de la reversa. */
  private async anular(
    operador: Operador,
    datos: { pago: PagoDeIsrRetenido; motivo: string; fecha: string },
  ): Promise<void> {
    const { pagosDeIsr, bancos, auditoria, eventos } = this.dependencias;
    const { pago, motivo, fecha } = datos;
    const hecha = await bancos.anularMovimiento(operador, {
      documentoId: pago.id,
      movimientoId: pago.movimientoId,
      motivo: `Anulado desde Planilla: ${motivo}`,
      fecha,
    });
    const contable = hecha.fechaDelInverso ?? fecha;
    await pagosDeIsr.anular(pago.id, { fecha: contable, motivo });
    await auditoria.registrar({
      recurso: RECURSO_DE_ISR,
      registroId: pago.id,
      accion: 'anular',
      anterior: pago,
      motivo,
    });
    const delEvento = await datosDelEventoDeIsr(this.dependencias, { operador, pago });
    await eventos.publicar([new PagoDeIsrAnulado({ ...delEvento, fechaDeAnulacion: contable })]);
  }
}
