import { basesDe } from '../bases.js';
import { calcularAportesPatronales, calcularIgssLaboral, cotizaAlIgss, type ContextoDeCuotas } from '../cuotas.js';
import { recortarALaLegal } from '../recorte-de-la-cuota.js';
import type { ConceptoDeCalculo, EmpresaDeCalculo, ParametrosDeCalculo } from '../entrada.js';
import { ConceptoDeSistemaFaltante } from '../errores-de-calculo.js';
import type { RecalculoDelRecibo } from '../recalculo.js';
import { retenerLoDeLeyDelFiniquito } from './cuota-asumida-del-finiquito.js';
import { aplicarDescuentosDelFiniquito } from './descuentos-de-finiquito.js';
import type { DatosDeDescuentosDelFiniquito } from './tipos-de-descuentos.js';
import type { LineaCalculada } from '../salida.js';

/** Las claves de las cuotas y aportes que el finiquito calcula sobre lo que afecta la seguridad social. */
const CLAVES_DE_CUOTAS = new Set(['igss_laboral', 'igss_patronal', 'irtra', 'intecap', 'igss_laboral_asumida']);

/** Lo que hace falta para calcular las cuotas del IGSS de un recibo de finiquito (§23.4.3). */
export interface DatosDeCuotasDeFiniquito {
  afiliadoIgss: boolean;
  empresa: EmpresaDeCalculo;
  parametros: Pick<ParametrosDeCalculo, 'igssLaboralPct' | 'igssPatronalPct' | 'irtraPct' | 'intecapPct'>;
  conceptos: readonly ConceptoDeCalculo[];
}

/** El contexto mínimo de las cuotas: el finiquito no provisiona cuotas omitidas (la relación terminó). */
export function contextoDeCuotas(datos: DatosDeCuotasDeFiniquito): ContextoDeCuotas {
  return {
    entrada: {
      trabajador: { afiliadoIgss: datos.afiliadoIgss },
      empresa: datos.empresa,
      parametros: datos.parametros,
      configuracion: { cuotasOmitidas: 'revelar' },
    },
    conceptoDeSistema(clave) {
      const concepto = datos.conceptos.find(({ claveDeSistema }) => claveDeSistema === clave);
      if (concepto === undefined) throw new ConceptoDeSistemaFaltante(clave);
      return concepto;
    },
  };
}

/** ¿Cotiza el recibo al IGSS? Solo si la persona está afiliada y la empresa inscrita o en trámite. */
export const cotizaElFiniquito = (datos: DatosDeCuotasDeFiniquito): boolean => cotizaAlIgss(contextoDeCuotas(datos));

/**
 * La cuota laboral y los aportes (IGSS patronal, IRTRA e INTECAP) sobre la base de seguridad social de las líneas: solo lo
 * que afecta la seguridad social cotiza (aguinaldo y Bono 14 no; una novedad de monto o las vacaciones compensadas, si la
 * empresa las marcó, sí). Sin bonificación ni provisiones.
 */
export function cuotasDeFiniquito(
  datos: DatosDeCuotasDeFiniquito,
  lineas: readonly LineaCalculada[],
): LineaCalculada[] {
  const contexto = contextoDeCuotas(datos);
  const { seguridadSocial } = basesDe(lineas);
  const laboral = calcularIgssLaboral(contexto, seguridadSocial);
  return [...(laboral === null ? [] : [laboral]), ...calcularAportesPatronales(contexto, seguridadSocial)];
}

const esCuota = ({ claveDeSistema }: LineaCalculada): boolean =>
  claveDeSistema !== null && CLAVES_DE_CUOTAS.has(claveDeSistema);

const cuotaLegal = (datos: DatosDeCuotasDeFiniquito, lineas: readonly LineaCalculada[]): number =>
  calcularIgssLaboral(contextoDeCuotas(datos), basesDe(lineas).seguridadSocial)?.monto ?? 0;

/**
 * Lo que cambia al ajustar una línea de un finiquito: las cuotas se calculan de nuevo con las bases que quedaron. Una
 * cuota que ya se ajustó a mano queda fija, como en el motor ordinario. Los descuentos programados se miden de nuevo, y lo
 * ajustado a mano en ellos se respeta (PL-8f).
 */
export function recalcularCuotasDeFiniquito(
  datos: DatosDeCuotasDeFiniquito & { descuentos?: DatosDeDescuentosDelFiniquito },
  lineas: readonly LineaCalculada[],
): RecalculoDelRecibo {
  const sinCalcular = lineas.filter((linea) => !esCuota(linea) || linea.origen === 'ajuste_manual');
  const recorte = recortarALaLegal(sinCalcular, cuotaLegal(datos, sinCalcular));
  const fijas = recorte.lineas;
  const omitir = new Set(fijas.filter(({ origen }) => origen === 'ajuste_manual').map(({ conceptoId }) => conceptoId));
  const nuevas = cuotasDeFiniquito(datos, fijas).filter(({ conceptoId }) => !omitir.has(conceptoId));
  const deLey = retenerLoDeLeyDelFiniquito([...fijas, ...nuevas], contextoDeCuotas(datos));
  const aplicados = aplicarDescuentosDelFiniquito(deLey.lineas, datos.descuentos);
  const saldos = (datos.descuentos?.descuentos ?? []).flatMap(({ id, saldo }): Array<[string, number]> =>
    saldo === null ? [] : [[id, saldo]],
  );
  return {
    lineas: aplicados.lineas,
    bajoElMinimo: false,
    avisosDeEmbargos: [...deLey.avisos, ...aplicados.avisos],
    saldosDeDescuentos: new Map(saldos),
    cuotaLaboralLegal: cuotaLegal(datos, aplicados.lineas),
    ...(recorte.recortada && { cuotaRecortadaA: cuotaLegal(datos, sinCalcular) }),
  };
}
