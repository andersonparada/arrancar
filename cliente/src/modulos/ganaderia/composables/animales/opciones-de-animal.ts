import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { PotreroParaElegir, RazaParaElegir } from '../../servicios/catalogos.api';
import { conOpcionActual } from '../catalogos/opciones-con-actual';

const porNombre = (a: { nombre: string }, b: { nombre: string }) => a.nombre.localeCompare(b.nombre, 'es');

/** Los potreros de la finca elegida: primero los de pastoreo y después las demás, cada grupo por nombre; sin finca no hay potreros que ofrecer (el potrero es de una finca). */
export function opcionesDePotreros(
  potreros: readonly PotreroParaElegir[],
  localidadId: string | null,
  actual?: { id: string | null; nombre: string | null },
): OpcionDeRegistro[] {
  const delaFinca = potreros
    .filter((potrero) => potrero.localidadId === localidadId)
    .sort((a, b) => Number(b.dePastoreo) - Number(a.dePastoreo) || porNombre(a, b));
  const base = [{ valor: null, texto: 'Sin potrero' }, ...delaFinca.map((p) => ({ valor: p.id, texto: p.nombre }))];
  return conOpcionActual(base, actual?.id ?? null, actual?.nombre ?? '');
}

/** Las razas de la especie del animal, por nombre; la que ya tiene se ofrece aunque esté inactiva. */
export function opcionesDeRazas(
  razas: readonly RazaParaElegir[],
  especie: string,
  actual?: { id: string | null; nombre: string | null },
): OpcionDeRegistro[] {
  const deLaEspecie = razas.filter((raza) => raza.especie === especie).sort(porNombre);
  const base = [{ valor: null, texto: 'Sin elegir' }, ...deLaEspecie.map((r) => ({ valor: r.id, texto: r.nombre }))];
  return conOpcionActual(base, actual?.id ?? null, actual?.nombre ?? '');
}

/** Los filtros del hato eligen una opción o «todas»: pone esa primera opción en lugar de «Sin elegir». */
export const conOpcionTodas = <T extends string | null>(
  opciones: { valor: T; texto: string }[],
  texto: string,
): { valor: T | null; texto: string }[] => [{ valor: null, texto }, ...opciones.filter((o) => o.valor !== null)];
