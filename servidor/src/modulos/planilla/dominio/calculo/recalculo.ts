import { avisosDeEmbargos } from './avisos-de-embargos.js';
import { crearContexto, type ContextoDeCalculo } from './contexto.js';
import { diasDeLosTramos } from './dias.js';
import type { EntradaDeCalculo } from './entrada.js';
import { estaBajoElMinimo } from './minimo.js';
import { lineasConDependientes } from './motor.js';
import type { AvisoDeRecibo, LineaCalculada } from './salida.js';

/** Los conceptos de sistema que se calculan de las bases: cuotas, aportes y provisiones. */
const CLAVES_DE_CARGAS = new Set([
  'igss_laboral',
  'igss_patronal',
  'irtra',
  'intecap',
  'igss_laboral_asumida',
  'provision_cuotas_omitidas',
  'provision_aguinaldo',
  'provision_bono_14',
  'provision_vacaciones',
  'provision_indemnizacion',
]);

/** El recibo después de recalcular lo que depende de un ajuste. */
export interface RecalculoDelRecibo {
  lineas: LineaCalculada[];
  /** ¿El salario del recibo queda bajo el mínimo con las líneas nuevas? (aviso `salario_bajo_el_minimo`). */
  bajoElMinimo: boolean;
  /** Los avisos de los embargos con las líneas nuevas (incluye lo fijado a mano). */
  avisosDeEmbargos: AvisoDeRecibo[];
}

/** ¿La línea sale de otras líneas? Las cuotas, los aportes y las provisiones, y los porcentajes y fórmulas de la condición. */
function dependeDeOtras(linea: LineaCalculada, contexto: ContextoDeCalculo): boolean {
  if (linea.origen === 'ajuste_manual') return false;
  if (linea.origen === 'descuento_programado') return true;
  if (linea.claveDeSistema !== null && CLAVES_DE_CARGAS.has(linea.claveDeSistema)) return true;
  const forma = contexto.conceptoPorId.get(linea.conceptoId)?.formaDeCalculo;
  return linea.origen === 'condicion' && (forma === 'porcentaje' || forma === 'formula');
}

/** Un descuento que no cupo en el neto vuelve a su monto completo: al recalcular se aplica de nuevo contra lo devengado. */
const conSuMontoCompleto = <T extends LineaCalculada>(linea: T): T =>
  linea.tipo === 'descuento'
    ? { ...linea, monto: linea.monto + linea.pendienteNoDescontado, pendienteNoDescontado: 0 }
    : linea;

/**
 * Recalcula, después de un ajuste manual, lo que depende de las líneas del recibo: la cuota laboral del IGSS, los aportes
 * (IGSS patronal, IRTRA, INTECAP), las provisiones, el ISR y los demás porcentajes y fórmulas (§24). Las líneas ajustadas
 * a mano antes quedan fijas, igual que las que no dependen de otras; los descuentos se aplican de nuevo al neto.
 * Las líneas nuevas del resultado no traen identificador: quien guarda lo asigna.
 */
export function recalcularDependientes<T extends LineaCalculada>(
  entrada: EntradaDeCalculo,
  lineas: readonly T[],
): RecalculoDelRecibo {
  const contexto = crearContexto(entrada);
  const dias = diasDeLosTramos(contexto);
  const fijas = lineas.filter((linea) => !dependeDeOtras(linea, contexto)).map(conSuMontoCompleto);
  const omitir = new Set(fijas.filter(({ origen }) => origen === 'ajuste_manual').map(({ conceptoId }) => conceptoId));
  const resultado = lineasConDependientes(contexto, { dias, fijas, omitir });
  return {
    lineas: resultado,
    bajoElMinimo: estaBajoElMinimo(contexto, dias, resultado),
    avisosDeEmbargos: avisosDeEmbargos(contexto, { dias, lineas: resultado }),
  };
}
