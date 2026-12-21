import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { avisosDelPeriodo, type PrestacionAnual } from '../dominio/periodo-de-prestacion.js';
import type { LoDebidoDeLaPrestacion } from './lo-debido-de-la-prestacion.js';
import type { ConsultasDePagosDePrestacion } from './puertos/puertos-de-pagos-de-prestacion.js';

/** Algo que decir de un pago que sí se registra: la columna a la que se refiere, su código y el texto. */
export interface AvisoDePago {
  campo: 'periodoDePrestacion' | 'monto';
  codigo: string;
  mensaje: string;
}

/** El pago ya registrado del que se avisa. */
export interface PagoParaAvisar {
  prestacion: PrestacionAnual;
  trabajadorId: string;
  fecha: string;
  periodo: string;
  planillaId: string;
}

export interface DependenciasDeAvisosDePago {
  pagos: Pick<ConsultasDePagosDePrestacion, 'pendientesDelPeriodo'>;
  loDebido: Pick<LoDebidoDeLaPrestacion, 'ejecutar'>;
}

/**
 * Los avisos de un pago de aguinaldo o de Bono 14 (§26.7 punto 2 b y respuesta del 2026-12-21): los del período (anticipo,
 * pago tardío, período antiguo; la misma regla de la ventana de captura) y el de pagar de más. Ninguno bloquea.
 */
export class AvisosDePagoDePrestacion {
  constructor(private readonly dependencias: DependenciasDeAvisosDePago) {}

  async de(operador: Operador, pago: PagoParaAvisar): Promise<AvisoDePago[]> {
    const delPeriodo = avisosDelPeriodo({ prestacion: pago.prestacion, fecha: pago.fecha, periodo: pago.periodo }).map(
      ({ codigo, texto }): AvisoDePago => ({ campo: 'periodoDePrestacion', codigo, mensaje: texto }),
    );
    const exceso = await this.avisoDeExceso(operador, pago);
    return exceso ? [...delPeriodo, exceso] : delPeriodo;
  }

  /** Lo pagado del período (recibos, saldo inicial, finiquito y novedades que aún no toma una planilla aprobada) pasa de lo que corresponde. */
  private async avisoDeExceso(operador: Operador, pago: PagoParaAvisar): Promise<AvisoDePago | null> {
    const { trabajadorId, prestacion, periodo, planillaId } = pago;
    const debido = await this.dependencias.loDebido.ejecutar(operador, {
      trabajadorId,
      prestacion,
      periodo,
      planillaId,
    });
    if (debido === null) return null;
    const pendientes = await this.dependencias.pagos.pendientesDelPeriodo({ trabajadorId, prestacion, periodo });
    const pagado = debido.yaPagado + pendientes;
    if (pagado <= debido.corresponde) return null;
    return {
      campo: 'monto',
      codigo: 'pago_de_prestacion_excede_lo_debido',
      mensaje: `Con este pago, lo pagado de ese período (Q${deCentavos(pagado)}) pasa de lo que le corresponde a la persona (Q${deCentavos(debido.corresponde)}). Pagar de más es decisión de la empresa: confírmelo antes de guardar.`,
    };
  }
}
