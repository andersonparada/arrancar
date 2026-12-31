import { comisionesDelFiniquito } from '../dominio/calculo/finiquito/comisiones-del-finiquito.js';
import {
  ganaComision,
  mesesQueFaltanParaLaIndemnizacion,
} from '../dominio/calculo/finiquito/comisiones-de-la-ventana.js';
import type { EntradaDeFiniquito } from '../dominio/calculo/finiquito/tipos.js';
import type { ConceptoDeCalculo } from '../dominio/calculo/entrada.js';
import type { AvisoDeRecibo, LineaCalculada } from '../dominio/calculo/salida.js';
import { avisosDeLaTerminacion } from './avisos-de-la-liquidacion.js';
import type { NovedadDeFiniquito, PoliticaDeFiniquito, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

/** Lo que se necesita para leer las comisiones anotadas en el finiquito. */
export interface ComisionesPorLeer {
  novedades: readonly NovedadDeFiniquito[];
  lineasDe: (novedades: readonly NovedadDeFiniquito[]) => LineaCalculada[];
  contexto: { politica: PoliticaDeFiniquito };
  /** El concepto del día de descanso de la comisión. */
  concepto: () => ConceptoDeCalculo;
}

/** Las comisiones anotadas en el finiquito: su día de descanso y lo que suman a los promedios. */
export function comisionesDe(relacion: RelacionPorLiquidar, datos: ComisionesPorLeer) {
  const { novedades, lineasDe, contexto, concepto } = datos;
  const suyas = novedades.filter(({ fecha }) => fecha <= relacion.fechaDeFin);
  const lineas = lineasDe(suyas);
  return comisionesDelFiniquito(
    lineas.map((linea, i) => ({ linea, fecha: suyas[i]!.fecha })),
    {
      relacionId: relacion.relacionId,
      condiciones: [...relacion.condicionesDeLaCadena, ...relacion.condiciones],
      comisionConSueldo: contexto.politica.comisionConSueldo ?? true,
      concepto,
    },
  );
}

/**
 * Lo que hay que decir de las comisiones del finiquito: que las anotadas ya entran en los promedios, que alguna no pagó su
 * descanso y, si la ley da indemnización (que se calcula fuera), con qué base y cuánta historia falta (DET-5B).
 */
export function avisosDeComisionDelFiniquito(
  relacion: RelacionPorLiquidar,
  { entrada, anotadas }: { entrada: EntradaDeFiniquito; anotadas: ReturnType<typeof comisionesDe> },
): AvisoDeRecibo[] {
  const { devengado, sinDescanso } = anotadas;
  const avisos: AvisoDeRecibo[] = devengado.length > 0 ? [{ codigo: 'comision_en_finiquito', detalle: null }] : [];
  if (sinDescanso) avisos.push({ codigo: 'comision_sin_descanso', detalle: null });
  const debe = avisosDeLaTerminacion(relacion).some(({ codigo }) => codigo === 'indemnizacion_fuera_del_sistema');
  if (debe && ganaComision(entrada)) {
    const faltan = String(mesesQueFaltanParaLaIndemnizacion(entrada));
    avisos.push({ codigo: 'indemnizacion_con_comisiones', detalle: faltan });
  }
  return avisos;
}
