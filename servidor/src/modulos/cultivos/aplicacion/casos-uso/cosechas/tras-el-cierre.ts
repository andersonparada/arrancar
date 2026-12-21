import type { Ciclo } from '../../../dominio/ciclo.js';
import { exigirDentroDeLaVentana, type ModoTrasCierre } from '../../../dominio/subproducto-tras-cierre.js';
import type { ParametrosDeCosecha } from '../../puertos/cosechas.js';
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
