import { CLAVES_DE_COMISION } from './comision.js';
import { avisosDeEmbargos } from './avisos-de-embargos.js';
import { basesDe } from './bases.js';
import { crearContexto, type ContextoDeCalculo } from './contexto.js';
import { diasDeLosTramos } from './dias.js';
import { calcularIgssLaboral } from './cuotas.js';
import type { EntradaDeCalculo } from './entrada.js';
import { estaBajoElMinimo } from './minimo.js';
import { lineasConDependientes } from './motor.js';
import { recortarALaLegal } from './recorte-de-la-cuota.js';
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
  /**
   * Solo en el finiquito: el saldo al corte (centavos) de cada descuento programado con saldo conocido, por su id. Con él
   * un ajuste a mano no puede pasar del saldo y lo que no cabe en lo disponible se reduce con aviso en vez de rechazarse.
   */
  saldosDeDescuentos?: ReadonlyMap<string, number>;
  /** La cuota laboral que manda la ley (centavos) con las líneas nuevas: un ajuste a mano no puede pasar de ella. */
  cuotaLaboralLegal?: number;
  /** La cuota fijada a mano que se recortó a la legal porque cambió el salario (centavos). */
  cuotaRecortadaA?: number;
}

/**
 * Las cargas y lo que sigue a la comisión (su sexta parte, su asueto y su complemento, PL-COM): se rehacen siempre.
 */
const seRehaceSiempre = ({ claveDeSistema }: LineaCalculada): boolean =>
  CLAVES_DE_CARGAS.has(claveDeSistema ?? '') || CLAVES_DE_COMISION.has(claveDeSistema ?? '');

/** ¿La línea sale de otras líneas? Las cuotas, los aportes y las provisiones, y los porcentajes y fórmulas de la condición. */
function dependeDeOtras(linea: LineaCalculada, contexto: ContextoDeCalculo): boolean {
  if (linea.origen === 'ajuste_manual') return false;
  if (linea.origen === 'descuento_programado') return true;
  if (seRehaceSiempre(linea)) return true;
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
  const medir = (con: LineaCalculada[]) => {
    const resultado = lineasConDependientes(contexto, { dias, fijas: con, omitir });
    return { resultado, legal: calcularIgssLaboral(contexto, basesDe(resultado).seguridadSocial)?.monto ?? 0 };
  };
  let { resultado, legal } = medir(fijas);
  const recorte = recortarALaLegal(fijas, legal);
  if (recorte.recortada) ({ resultado, legal } = medir(recorte.lineas));
  return {
    lineas: resultado,
    bajoElMinimo: estaBajoElMinimo(contexto, dias, resultado),
    avisosDeEmbargos: avisosDeEmbargos(contexto, { dias, lineas: resultado }),
    cuotaLaboralLegal: legal,
    ...(recorte.recortada && { cuotaRecortadaA: legal }),
  };
}
