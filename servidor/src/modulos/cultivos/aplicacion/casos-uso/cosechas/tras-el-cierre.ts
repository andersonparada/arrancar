import type { Ciclo } from '../../../dominio/ciclo.js';
import { exigirDentroDeLaVentana, type ModoTrasCierre } from '../../../dominio/subproducto-tras-cierre.js';
import { OtrosIngresosSinEnlace } from '../../../dominio/errores-de-cosechas.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EnlacesDeOtrosIngresos, ParametrosDeCosecha } from '../../puertos/cosechas.js';
import { rechazarPorCicloCerrado } from './dependencias-de-cosechas.js';

/** Cómo entra una cosecha de subproductos a un ciclo cerrado: a costo cero o como otros ingresos (la cuenta la pone el enlace del rol en Contabilidad). */
export interface TrasElCierre {
  modo: ModoTrasCierre;
}

interface Entrada {
  ciclo: Ciclo;
  papeles: readonly string[];
  fecha: string;
  hoy: string;
  parametros: ParametrosDeCosecha;
}

/**
 * Qué hace una cosecha con el ciclo en el estado que tiene: con el ciclo abierto devuelve nulo (se costea normal). Con el
 * ciclo cerrado solo entran subproductos, y solo si la empresa eligió `costo_cero` u `otros_ingresos`, dentro de la
 * ventana de días.
 * @throws SubproductoDeCicloCerrado si la empresa eligió `rechazar`; CosechaDeCicloCerrado si no son solo subproductos.
 * @throws CosechaAnteriorAlCierre o SubproductoFueraDeVentana si no cumple.
 */
export function decidirTrasElCierre(entrada: Entrada): TrasElCierre | null {
  const { ciclo, papeles, fecha, hoy, parametros } = entrada;
  if (ciclo.estaAbierto()) return null;
  const modo = parametros.subproductoTrasCierre;
  const soloSubproductos = papeles.every((papel) => papel === 'subproducto');
  if (modo === 'rechazar' || !ciclo.estaCerrado() || !soloSubproductos) rechazarPorCicloCerrado(ciclo, papeles);
  const fechaDeCierre = ciclo.instantanea().fechaDeCierre ?? hoy;
  exigirDentroDeLaVentana({ fechaDeCierre, fecha, hoy, dias: parametros.diasSubproductoTrasCierre });
  return { modo };
}

/**
 * Con `otros_ingresos` y Contabilidad activa, alguno de los roles `otros_ingresos_de_subproductos` u `otros_ingresos` debe
 * tener enlace: es un control contable y no se puede apagar. Con Contabilidad apagada no hay partida y la cosecha entra.
 * @throws OtrosIngresosSinEnlace si no tiene ninguno de los dos enlaces.
 */
export async function exigirEnlaceDeOtrosIngresos(
  enlaces: EnlacesDeOtrosIngresos,
  operador: Operador,
  trasCierre: TrasElCierre | null,
): Promise<void> {
  if (trasCierre?.modo !== 'otros_ingresos') return;
  const faltan = await enlaces.rolesPorEnlazar(operador);
  if (faltan.length > 0) throw new OtrosIngresosSinEnlace(faltan);
}
