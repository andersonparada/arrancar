import type { DatosVariedad, Variedad } from '../../servicios/variedades.api';

/** Lo que muestra la ventana mientras se edita una variedad. */
export interface EdicionDeVariedad {
  abierta: boolean;
  id: string | null;
  nombre: string;
  activo: boolean;
}

/** La ventana abierta con los datos de la variedad, o vacía si es nueva. */
export function edicionDeVariedad(variedad?: Variedad): EdicionDeVariedad {
  if (!variedad) return { abierta: true, id: null, nombre: '', activo: true };
  return { abierta: true, id: variedad.id, nombre: variedad.nombre, activo: variedad.activo };
}

/** Lo que se manda al servidor. */
export const datosDeVariedad = (edicion: EdicionDeVariedad): DatosVariedad => ({
  nombre: edicion.nombre.trim(),
  activo: edicion.activo,
});

/** Las variedades por nombre, con las inactivas al final. */
export const variedadesOrdenadas = (variedades: readonly Variedad[]): Variedad[] =>
  [...variedades].sort(
    (a, b) => Number(!a.activo) - Number(!b.activo) || a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }),
  );
