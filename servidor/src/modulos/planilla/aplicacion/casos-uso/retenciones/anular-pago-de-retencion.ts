import type { ComoLoAnuloBancos } from '../../../../core/contratos/planilla.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PagoDeRetencionInvalido } from '../../../dominio/embargos/errores-de-pago-de-retencion.js';
import { exigirMotivoDePago } from '../../../dominio/pagos/reglas-de-pago.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { PagoDeRetencionDto } from '../../dto/pago-de-retencion.dto.js';
import type { PagoRegistrado } from '../../puertos/puertos-de-pagos-de-retenciones.js';
import { exigirBancos, fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import { aPagoDeRetencionDto } from './a-dto-de-pago-de-retencion.js';
import {
  RECURSO_DE_PAGOS_DE_RETENCIONES,
  exigirPagoCompleto,
  pagoVisible,
  type DependenciasDeRetenciones,
} from './dependencias-de-retenciones.js';
import { publicarPagoDeRetencionAnulado } from './eventos-de-retenciones.js';
import { numeroDelPago } from './salida-del-dinero.js';

export interface AnulacionSolicitada {
  pagoId: string;
  motivo: string;
  /** `AAAA-MM-DD`: hoy si falta. */
  fecha?: string | null | undefined;
  vista: VistaDeDescuentos;
}

const PARTIDA_A_MANO = {
  codigo: 'deshacer_la_partida_de_caja',
  detalle: 'Si el contador ya pasó esta salida de la caja al banco, debe deshacer también esa partida.',
};

/**
 * Anula un pago de retenciones: lo retenido vuelve a estar por entregar y una liberación usada queda otra vez disponible.
 * Si salió por Bancos se anula allá con un motivo neutro, y la fecha guardada es la contable, la misma del banco (A4).
 */
export class AnularPagoDeRetencion {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /**
   * @throws MotivoDePagoInvalido, RecursoNoEncontrado, PagoFueraDeAlcance, PagoDeRetencionInvalido, FechaDePagoInvalida,
   *   PeriodoContableCerrado, RequiereBancos, lo que rechace Bancos y `anula_otra_persona` de la base.
   */
  ejecutar(operador: Operador, datos: AnulacionSolicitada): Promise<PagoDeRetencionDto> {
    const motivo = exigirMotivoDePago(datos.motivo);
    const { unidadDeTrabajo, pagos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pago = await pagoVisible(pagos, { id: datos.pagoId, vista: datos.vista });
      exigirPagoCompleto(pago);
      const fecha = await this.fechaDeLaAnulacion(operador, { pago, fecha: datos.fecha });
      const { guardada, anulacionEnBancos } = await this.anularEnBancos(operador, { pago, fecha });
      await pagos.anular(pago.id, { fecha: guardada, motivo });
      const informado = { empresaId: operador.empresaId, pago, fechaDeAnulacion: guardada, anulacionEnBancos };
      await publicarPagoDeRetencionAnulado(this.dependencias, informado);
      await this.dejarRastro(pago, { vista: datos.vista, motivo });
      const anulado = await pagoVisible(pagos, { id: pago.id, vista: datos.vista });
      const avisos = esSalidaSinEfectivo(pago) ? [PARTIDA_A_MANO] : [];
      return aPagoDeRetencionDto(anulado, { vista: datos.vista, avisos });
    });
  }

  private async fechaDeLaAnulacion(
    operador: Operador,
    { pago, fecha }: { pago: PagoRegistrado; fecha: string | null | undefined },
  ): Promise<string> {
    if (pago.estado === 'anulado') throw new PagoDeRetencionInvalido('El pago ya está anulado.');
    const pedida = await fechaDeOperacion(this.dependencias, operador, fecha);
    if (pedida < pago.fecha) throw new PagoDeRetencionInvalido('La anulación no puede ser anterior al pago.');
    return pedida;
  }

  /** @returns la fecha contable (la del inverso o, si Bancos anuló sin él, la del pago) y cómo la anuló. */
  private async anularEnBancos(
    operador: Operador,
    { pago, fecha }: { pago: PagoRegistrado; fecha: string },
  ): Promise<{ guardada: string } & ComoLoAnuloBancos> {
    if (pago.movimientoId === null) return { guardada: fecha, anulacionEnBancos: null };
    const { bancos } = this.dependencias;
    await exigirBancos(bancos, operador);
    const { forma, fechaDelInverso } = await bancos.anularMovimiento(operador, {
      documentoId: pago.id,
      movimientoId: pago.movimientoId,
      motivo: `Pago ${numeroDelPago(pago)} de retenciones`,
      fecha,
    });
    const sinInverso = forma === 'sin_inverso';
    return {
      guardada: sinInverso ? pago.fecha : (fechaDelInverso ?? fecha),
      anulacionEnBancos: sinInverso ? 'sin_inverso' : 'con_inverso',
    };
  }

  private async dejarRastro(
    pago: PagoRegistrado,
    { vista, motivo }: { vista: VistaDeDescuentos; motivo: string },
  ): Promise<void> {
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_PAGOS_DE_RETENCIONES,
      registroId: pago.id,
      accion: 'anular',
      anterior: aPagoDeRetencionDto(pago, { vista }),
      motivo,
    });
  }
}

const esSalidaSinEfectivo = ({ forma, medioReal }: PagoRegistrado): boolean =>
  forma === 'sin_banco' && medioReal !== 'efectivo';
