import type { PrecioQueNoAlcanza } from '../../servicios/labores.tipos';
import { lugarDelPrecio, tituloDeForma, type Formatos } from './detalles-de-labor';

export interface PrecioCorto {
  clave: string;
  titulo: string;
  explicacion: string;
  fila: PrecioQueNoAlcanza;
}

function explicacionDe(fila: PrecioQueNoAlcanza, hoy: string, formatos: Formatos): string {
  const lugar = lugarDelPrecio(fila.localidadId, fila.localidadNombre);
  const cuando = fila.desde <= hoy ? 'hoy' : `desde el ${formatos.fecha(fila.desde)}`;
  const unidad = fila.forma === 'hora' ? 'por hora' : 'por día';
  return `${lugar}: ${formatos.precio(fila.precio)} ${unidad}. El mínimo del día ${cuando} es ${formatos.precio(fila.minimoDiario)}.`;
}

/** Los precios que ya no alcanzan, primero los de hoy y luego por labor. */
export function preciosCortos(filas: readonly PrecioQueNoAlcanza[], hoy: string, formatos: Formatos): PrecioCorto[] {
  return [...filas]
    .sort((a, b) => Number(a.desde > hoy) - Number(b.desde > hoy) || a.labor.localeCompare(b.labor, 'es'))
    .map((fila) => ({
      clave: `${fila.formaDeLaborId}:${fila.localidadId ?? ''}`,
      titulo: `${fila.labor} · ${tituloDeForma({ ...fila, unidad: null }).toLowerCase()}`,
      explicacion: explicacionDe(fila, hoy, formatos),
      fila,
    }));
}
