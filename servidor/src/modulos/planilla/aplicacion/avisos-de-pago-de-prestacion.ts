import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { avisosDelPeriodo, type PrestacionAnual } from '../dominio/periodo-de-prestacion.js';
import type { LoDebidoDeLaPrestacion, LoDebidoDeUnPeriodo } from './lo-debido-de-la-prestacion.js';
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
  /** Centavos del pago que se está escribiendo y todavía no es una novedad. */
  porRegistrar?: number;
  /** Centavos de este mismo pago si ya es una novedad (la fila del Excel): no cuentan como un pago anterior. */
  yaRegistrado?: number;
}

/** La fecha con que la planilla carga la provisión; `null` si no hay contabilidad que la lleve. */
export interface DevengoDeLaProvision {
  de(operador: Operador, planillaId: string): Promise<string | null>;
}

export interface DependenciasDeAvisosDePago {
  devengo: DevengoDeLaProvision;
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
    const devengo = await this.dependencias.devengo.de(operador, pago.planillaId);
    const delPeriodo = avisosDelPeriodo({
      prestacion: pago.prestacion,
      fecha: pago.fecha,
      periodo: pago.periodo,
      ...(devengo !== null && { finDeLaPlanilla: devengo }),
    }).map(({ codigo, texto }): AvisoDePago => ({ campo: 'periodoDePrestacion', codigo, mensaje: texto }));
    const exceso = await this.avisoDeExceso(operador, pago);
    return exceso ? [...delPeriodo, exceso] : delPeriodo;
  }

  /**
   * Lo pagado de todo el período (recibos, saldo inicial, finiquito y novedades que aún no toma una planilla aprobada o
   * pagada) pasa de lo que corresponde hasta el corte; solo se tolera el redondeo a centavos.
   */
  private async avisoDeExceso(operador: Operador, pago: PagoParaAvisar): Promise<AvisoDePago | null> {
    const { trabajadorId, prestacion, periodo, planillaId, fecha } = pago;
    const debido = await this.dependencias.loDebido.ejecutar(operador, {
      trabajadorId,
      prestacion,
      periodo,
      planillaId,
      fechaDelPago: fecha,
    });
    if (debido === null) return null;
    const pendientes = await this.dependencias.pagos.pendientesDelPeriodo({ trabajadorId, prestacion, periodo });
    const anteriores = debido.yaPagado + pendientes - (pago.yaRegistrado ?? 0);
    const mensaje = mensajeDelPago(debido, {
      anteriores,
      pagado: debido.yaPagado + pendientes + (pago.porRegistrar ?? 0),
    });
    return mensaje === null ? null : { campo: 'monto', codigo: 'pago_de_prestacion_excede_lo_debido', mensaje };
  }
}

const fechaLegible = (fecha: string): string => fecha.split('-').reverse().join('/');

/** `null` si no hay nada que decir: no pasa de lo que corresponde o, sin con qué calcularlo, es el primer pago. */
function mensajeDelPago(debido: LoDebidoDeUnPeriodo, cifras: { anteriores: number; pagado: number }): string | null {
  const { corresponde } = debido;
  if (corresponde === null) {
    return cifras.anteriores <= 0
      ? null
      : `Ya hay pagos de este período (Q${deCentavos(cifras.anteriores)}) y no hay con qué calcular lo que corresponde, porque faltan recibos o salario. Revise que no se esté pagando dos veces.`;
  }
  return cifras.pagado <= corresponde ? null : mensajeDeExceso({ ...debido, corresponde }, cifras.pagado);
}

/** Con el período abierto, lo que pasa es un anticipo que se recupera en el finiquito; con el período cerrado, una liberalidad. */
function mensajeDeExceso(debido: LoDebidoDeUnPeriodo & { corresponde: number }, pagado: number): string {
  const cifras = `Q${deCentavos(pagado)} de Q${deCentavos(debido.corresponde)}`;
  if (debido.abierto) {
    return `El pago pasa de lo ganado a la fecha (${cifras}). Si la persona se va antes del ${fechaLegible(debido.finDelPeriodo)}, la diferencia es un anticipo que se descuenta en el finiquito (CT art. 99).`;
  }
  return `Lo pagado pasa de lo que corresponde al período (${cifras}). Pagar de más es liberalidad de la empresa. Si su empresa paga más por pacto o contrato, ignore este aviso.`;
}
