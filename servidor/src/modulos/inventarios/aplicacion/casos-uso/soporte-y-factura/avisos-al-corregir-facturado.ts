import { avisosAlCorregirFacturado, facturasAnotadas } from '../../../dominio/avisos-de-soporte.js';
import type { LineaDeAjusteEscrita } from '../../../dominio/ajuste.js';
import type { DependenciasDeAjustes } from '../ajustes/dependencias-de-ajustes.js';

/** Al aprobar un error de registro: avisa si el faltante que corrige ya se facturó (§INV-SF L). */
export async function avisosDeLoYaFacturado(
  dependencias: DependenciasDeAjustes,
  lineas: readonly Pick<LineaDeAjusteEscrita, 'causa' | 'movimientoDeOrigenId'>[],
): Promise<string[]> {
  const origenes = lineas
    .filter((linea) => linea.causa === 'error_de_registro')
    .flatMap((linea) => linea.movimientoDeOrigenId ?? []);
  if (origenes.length === 0) return [];
  const faltantes = await dependencias.soporteYFactura.faltantesDeMovimientos(origenes);
  return avisosAlCorregirFacturado(facturasAnotadas(faltantes.map(({ linea }) => linea)));
}
