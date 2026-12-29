import { cobraPorCalendario } from './datos-de-puesto.js';
import type { TipoDePago } from './datos-de-puesto.js';
import { sumarDias } from './periodos-de-planilla.js';

/**
 * Una relación vigente por jornal, destajo o mixto que no tiene novedades en `planilla.relaciones.dias_sin_actividad`
 * días (`docs/modulos/diseno-planilla.md` §3.5, D22-9): entre cosechas acumula antigüedad (CT art. 26). Cuenta desde la
 * última novedad o, si no tiene, desde el inicio de la relación.
 */
export function relacionSinActividad(
  relacion: { tipoDePago: TipoDePago; fechaDeInicio: string; ultimaNovedad: string | null },
  contexto: { hoy: string; diasSinActividad: number },
): boolean {
  if (cobraPorCalendario(relacion.tipoDePago)) return false;
  const desde =
    relacion.ultimaNovedad !== null && relacion.ultimaNovedad > relacion.fechaDeInicio
      ? relacion.ultimaNovedad
      : relacion.fechaDeInicio;
  return sumarDias(desde, contexto.diasSinActividad) < contexto.hoy;
}
