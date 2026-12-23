import type { PapelDeProducto } from './productos-de-cultivo.js';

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
  /** Lo que se cosechó para el contrato (en sus parcelas y en su vigencia), con el papel con que se cosechó. */
  cosechados: ReadonlyMap<string, PapelDeProducto>;
  /** El principal que hoy tiene el catálogo para el destino del ciclo: solo desempata. */
  principalDeHoy: string | null;
  delContrato: string | null;
}

/** Lo cosechado que puede reemplazar al pactado: los subproductos solo cuentan cuando son el artículo del contrato. */
export const disponiblesDe = (cosechados: ReadonlyMap<string, PapelDeProducto>): string[] =>
  [...cosechados].filter(([, papel]) => papel !== 'subproducto').map(([articuloId]) => articuloId);

/** El que se cosechó como principal; con varios, el que hoy lo es; sin ninguno, el principal de hoy o el único otro. */
function elegidoEntre(disponibles: readonly string[], { cosechados, principalDeHoy }: Cosechado): string | null {
  const comoPrincipal = disponibles.filter((id) => cosechados.get(id) === 'principal');
  if (comoPrincipal.length === 1) return comoPrincipal[0]!;
  const candidatos = comoPrincipal.length > 0 ? comoPrincipal : disponibles;
  if (principalDeHoy !== null && candidatos.includes(principalDeHoy)) return principalDeHoy;
  return candidatos.length === 1 ? candidatos[0]! : null;
}

/** Sin el pactado: con lo que se cosechó o, si no hay con qué escoger, en cero. */
function sinElPactado(entrada: Cosechado, disponibles: string[]): EleccionDeProducto {
  const { delContrato, principalDeHoy } = entrada;
  const porOmision = delContrato ?? principalDeHoy;
  if (disponibles.length === 0) return { articuloId: porOmision, situacion: 'sin_cosecha', otros: [] };
  const elegido = elegidoEntre(disponibles, entrada);
  if (elegido === null) return { articuloId: porOmision ?? disponibles[0]!, situacion: 'varios', otros: disponibles };
  const situacion = delContrato === null ? 'sin_articulo' : 'otro_del_pactado';
  return { articuloId: elegido, situacion, otros: disponibles.filter((id) => id !== elegido) };
}

/** Manda el artículo del contrato si se cosechó (`diseno-cultivos.md`, CU-5de, respuesta del 2026-12-22, P-3). */
export function elegirProductoDeLaRenta(entrada: Cosechado): EleccionDeProducto {
  const { delContrato, cosechados } = entrada;
  const disponibles = disponiblesDe(cosechados);
  if (delContrato !== null && cosechados.has(delContrato))
    return { articuloId: delContrato, situacion: 'pactado', otros: disponibles.filter((id) => id !== delContrato) };
  return sinElPactado(entrada, disponibles);
}
