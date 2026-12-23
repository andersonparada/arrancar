import { principalDelDestino, type ProductoDeUnDestino } from './producto-principal.js';

/**
 * Con qué producto se calcula al cerrar la renta en porcentaje sin devengos: el pactado; otro, porque el pactado no se
 * cosechó; uno, porque el contrato no tiene artículo; ninguno, porque no se cosechó nada o porque hay varios.
 */
export type SituacionDelProducto = 'pactado' | 'otro_del_pactado' | 'sin_articulo' | 'sin_cosecha' | 'varios';

export interface EleccionDeProducto {
  /** Nulo si ni el contrato ni el cultivo dicen cuál. */
  articuloId: string | null;
  situacion: SituacionDelProducto;
  /** Los demás productos cosechados (sin subproductos); con `varios`, todos los que hay. */
  otros: string[];
}

interface Cosechado {
  delCultivo: readonly ProductoDeUnDestino[];
  /** Los artículos que se cosecharon para el contrato: en sus parcelas y en su vigencia. */
  cosechados: ReadonlySet<string>;
  destinoId: string | null;
  delContrato: string | null;
}

/** Lo cosechado que puede reemplazar al pactado: los subproductos solo cuentan cuando son el artículo del contrato. */
function disponiblesDe({ delCultivo, cosechados }: Cosechado): string[] {
  const ids = delCultivo
    .filter((producto) => producto.papel !== 'subproducto' && cosechados.has(producto.articuloId))
    .map((producto) => producto.articuloId);
  return [...new Set(ids)];
}

/** El principal del destino si se cosechó; si no, el único otro que haya. */
function elegidoEntre(disponibles: readonly string[], principal: string | null): string | null {
  if (principal !== null && disponibles.includes(principal)) return principal;
  return disponibles.length === 1 ? disponibles[0]! : null;
}

/** Sin el pactado: con lo que se cosechó o, si no hay con qué escoger, en cero. */
function sinElPactado(entrada: Cosechado, disponibles: string[]): EleccionDeProducto {
  const { delContrato } = entrada;
  const principal = principalDelDestino(entrada.delCultivo, entrada.destinoId)?.articuloId ?? null;
  const porOmision = delContrato ?? principal;
  if (disponibles.length === 0) return { articuloId: porOmision, situacion: 'sin_cosecha', otros: [] };
  const elegido = elegidoEntre(disponibles, principal);
  if (elegido === null) return { articuloId: porOmision ?? disponibles[0]!, situacion: 'varios', otros: disponibles };
  const situacion = delContrato === null ? 'sin_articulo' : 'otro_del_pactado';
  return { articuloId: elegido, situacion, otros: disponibles.filter((id) => id !== elegido) };
}

/** Manda el artículo del contrato si se cosechó (`diseno-cultivos.md`, CU-5de, respuesta del 2026-12-22, P-3). */
export function elegirProductoDeLaRenta(entrada: Cosechado): EleccionDeProducto {
  const { delContrato, cosechados } = entrada;
  const disponibles = disponiblesDe(entrada);
  if (delContrato !== null && cosechados.has(delContrato))
    return { articuloId: delContrato, situacion: 'pactado', otros: disponibles.filter((id) => id !== delContrato) };
  return sinElPactado(entrada, disponibles);
}
