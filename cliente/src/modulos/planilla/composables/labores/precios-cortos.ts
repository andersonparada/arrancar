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
  const minimo = `${cuando} es ${formatos.precio(fila.minimoDiario)}`;
  if (!fila.porHora) return `${lugar}: ${formatos.precio(fila.precio)} por día. El mínimo del día ${minimo}.`;
  const { horas, enElDia, haceFalta } = fila.porHora;
  const cuenta = `${formatos.precio(fila.precio)} por hora son ${formatos.precio(enElDia)} en ${horas} horas`;
  return `${lugar}: ${cuenta}; el mínimo del día ${minimo}: hacen falta ${formatos.precio(haceFalta)} por hora.`;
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
