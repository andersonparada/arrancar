import { unidadSegun } from '../../../core/compartido/dominio/unidades-en-frase.js';
import type { LoteRendido, ProductoRendido } from './rendimiento-de-lote.js';

/** «libra», «unidad», «porción» y «caja» piden «dañada»; «litro» y «galón», «dañado». */
const FEMENINA = /^\S*(a|ad|ión)(\s|$)/i;

function conDano(cuanto: number, unidad: string): string {
  const redondeado = Math.round(cuanto / 100) / 100;
  const genero = FEMENINA.test(unidad) ? 'dañad' + 'a' : 'dañado';
  const plural = redondeado === 1 ? '' : 's';
  return `${redondeado.toLocaleString('es-GT')} ${unidadSegun(redondeado, unidad)} ${genero}${plural}`;
}

const librasConDano = ({ buena, danada, libras }: ProductoRendido): number =>
  danada > 0 ? ((libras ?? 0) * danada) / (buena + danada) : 0;

function porUnidadDe(productos: readonly ProductoRendido[]): string[] {
  const sumas = new Map<string, number>();
  for (const { unidad, danada } of productos) {
    if (danada > 0) sumas.set(unidad, (sumas.get(unidad) ?? 0) + danada);
  }
  return [...sumas].map(([unidad, cuanto]) => conDano(cuanto, unidad));
}

/** Lo dañado de lo que salió («de eso, 20 libras dañadas»), sin cambiar ningún cálculo; nulo si nada se dañó. */
export function danadoEnPalabras({ pesos, productos }: LoteRendido): string | null {
  if (pesos) {
    const libras = productos.reduce((total, producto) => total + librasConDano(producto), 0);
    return libras > 0 ? `de eso, ${conDano(libras, 'Libra')}` : null;
  }
  const partes = porUnidadDe(productos);
  return partes.length ? `de lo que salió, ${partes.join(' y ')}` : null;
}
