import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { avisosDelPeriodo, type PrestacionAnual } from '../dominio/periodo-de-prestacion.js';
import { seTolera, type CifrasDeLaPrestacion } from '../dominio/tolerancia-de-prestacion-de-mas.js';
import type { LoDebidoDeLaPrestacion, LoDebidoDeUnPeriodo } from './lo-debido-de-la-prestacion.js';
import type { LectorDeHistorialDeFiniquito } from './puertos/puertos-de-finiquito.js';
import type { ConsultasDePagosDePrestacion, PoliticaDePrestaciones } from './puertos/puertos-de-pagos-de-prestacion.js';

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
  politica: Pick<PoliticaDePrestaciones, 'toleranciaDeMas'>;
  /** Para nombrar a quien entró después del período que se le paga. */
  historial: Pick<LectorDeHistorialDeFiniquito, 'nombres'>;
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
   * pagada) pasa de lo que corresponde hasta el corte, y de la tolerancia con que la planilla pide motivo.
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
    const pagado = debido.yaPagado + pendientes + (pago.porRegistrar ?? 0);
    const { ingresoPosterior } = debido;
    if (await this.seTolera(operador, { corresponde: debido.corresponde, pagado })) return null;
    const mensaje =
      ingresoPosterior && pagado > 0
        ? await this.mensajeDeIngresoPosterior(pago, ingresoPosterior)
        : mensajeDelPago(debido, { prestacion, anteriores, pagado });
    return mensaje === null ? null : { campo: 'monto', codigo: 'pago_de_prestacion_excede_lo_debido', mensaje };
  }

  /** La tolerancia solo se lee si hay exceso: al importar de Excel se pasa por aquí en cada fila. */
  private async seTolera(operador: Operador, cifras: CifrasDeLaPrestacion): Promise<boolean> {
    if (cifras.corresponde === null || cifras.pagado <= cifras.corresponde) return false;
    return seTolera(cifras, await this.dependencias.politica.toleranciaDeMas(operador));
  }

  private async mensajeDeIngresoPosterior(pago: PagoParaAvisar, ingreso: string): Promise<string> {
    const nombres = await this.dependencias.historial.nombres([pago.trabajadorId]);
    const nombre = nombres.get(pago.trabajadorId) ?? 'La persona';
    const prestacion = NOMBRES[pago.prestacion];
    return `${nombre} entró el ${fechaLegible(ingreso)}, después de este período: no le corresponde ${prestacion} de él (Q0.00). Revise el período. Si trabajó antes, corrija la fecha de ingreso o la antigüedad. Si es un regalo de la empresa, use otro concepto.`;
  }
}

const NOMBRES: Record<PrestacionAnual, string> = { aguinaldo: 'aguinaldo', bono_14: 'Bono 14' };

const fechaLegible = (fecha: string): string => fecha.split('-').reverse().join('/');

interface CifrasDelPago {
  prestacion: PrestacionAnual;
  anteriores: number;
  pagado: number;
}

/** `null` si no hay nada que decir: no pasa de lo que corresponde o, sin con qué calcularlo, es el primer pago. */
function mensajeDelPago(debido: LoDebidoDeUnPeriodo, cifras: CifrasDelPago): string | null {
  const { corresponde } = debido;
  if (corresponde === null) {
    return cifras.anteriores <= 0
      ? null
      : `Ya hay pagos de este período (Q${deCentavos(cifras.anteriores)}) y no hay con qué calcular lo que corresponde, porque faltan recibos o salario. Revise que no se esté pagando dos veces.`;
  }
  return cifras.pagado <= corresponde ? null : mensajeDeExceso({ ...debido, corresponde }, cifras);
}

/** Con el período abierto el finiquito resta hasta dejar en cero; ni entonces ni cerrado se descuenta solo el sobrante. */
function mensajeDeExceso(
  debido: LoDebidoDeUnPeriodo & { corresponde: number },
  { prestacion, pagado }: CifrasDelPago,
): string {
  const cifras = `Q${deCentavos(pagado)} de Q${deCentavos(debido.corresponde)}`;
  if (debido.abierto) {
    return `El pago pasa de lo ganado a la fecha (${cifras}). Si la persona se va antes del ${fechaLegible(debido.finDelPeriodo)}, el finiquito resta lo pagado solo hasta dejar en cero esta prestación. Lo que sobre no se descuenta solo: se avisará a quien apruebe. Guarde el recibo firmado o con huella que diga "a cuenta del ${NOMBRES[prestacion]}".`;
  }
  return `Lo pagado pasa de lo que corresponde al período (${cifras}). La diferencia no se descuenta sola. Si fue un error, corríjalo antes de aprobar. Si su empresa paga más por pacto, contrato o costumbre, siga adelante.`;
}
