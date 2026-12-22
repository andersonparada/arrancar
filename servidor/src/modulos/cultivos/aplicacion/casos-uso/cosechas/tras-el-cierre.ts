import type { Ciclo } from '../../../dominio/ciclo.js';
import { CuentaDeOtrosIngresosInvalida } from '../../../dominio/errores-de-cosechas.js';
import { exigirDentroDeLaVentana, type ModoTrasCierre } from '../../../dominio/subproducto-tras-cierre.js';
import type { ParametrosDeCosecha, ReferenciasDeCosechas } from '../../puertos/cosechas.js';
import { rechazarPorCicloCerrado } from './dependencias-de-cosechas.js';

/** Cómo entra una cosecha de subproductos a un ciclo cerrado, y contra qué cuenta si es `otros_ingresos`. */
export interface TrasElCierre {
  modo: ModoTrasCierre;
  cuentaDeOtrosIngresosId: string | null;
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
 * ventana de días y, con `otros_ingresos`, con una cuenta de resultados válida.
 * @throws SubproductoDeCicloCerrado si la empresa eligió `rechazar`; CosechaDeCicloCerrado si no son solo subproductos.
 * @throws CosechaAnteriorAlCierre, SubproductoFueraDeVentana o CuentaDeOtrosIngresosInvalida si no cumple.
 */
export async function decidirTrasElCierre(
  referencias: Pick<ReferenciasDeCosechas, 'esCuentaDeResultados'>,
  entrada: Entrada,
): Promise<TrasElCierre | null> {
  const { ciclo, papeles, fecha, hoy, parametros } = entrada;
  if (ciclo.estaAbierto()) return null;
  const modo = parametros.subproductoTrasCierre;
  const soloSubproductos = papeles.every((papel) => papel === 'subproducto');
  if (modo === 'rechazar' || !ciclo.estaCerrado() || !soloSubproductos) rechazarPorCicloCerrado(ciclo, papeles);
  const fechaDeCierre = ciclo.instantanea().fechaDeCierre ?? hoy;
  exigirDentroDeLaVentana({ fechaDeCierre, fecha, hoy, dias: parametros.diasSubproductoTrasCierre });
  return { modo, cuentaDeOtrosIngresosId: await cuentaSiHaceFalta(referencias, entrada) };
}

async function cuentaSiHaceFalta(
  referencias: Pick<ReferenciasDeCosechas, 'esCuentaDeResultados'>,
  { parametros }: Entrada,
): Promise<string | null> {
  if (parametros.subproductoTrasCierre !== 'otros_ingresos') return null;
  const cuenta = parametros.cuentaDeOtrosIngresosId;
  if (cuenta === null || !(await referencias.esCuentaDeResultados(cuenta))) throw new CuentaDeOtrosIngresosInvalida();
  return cuenta;
}
