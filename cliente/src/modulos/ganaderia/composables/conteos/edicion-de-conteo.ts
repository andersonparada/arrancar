import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { AlcanceDeConteo, DatosDeConteo } from '../../servicios/conteos.api';
import { hoyEnIso } from '../animales/edicion-de-animal';

/** Lo que se escribe para abrir un conteo. */
export interface EdicionDeConteo {
  localidadId: string | null;
  fecha: string;
  alcance: AlcanceDeConteo;
  responsable: string;
  observaciones: string;
}

export const conteoNuevo = (
  responsable = '',
  hoy: string = hoyEnIso(),
  alcance: AlcanceDeConteo = 'finca',
): EdicionDeConteo => ({
  localidadId: null,
  fecha: hoy,
  alcance,
  responsable,
  observaciones: '',
});

/** Lo que falta para abrir, dicho como instrucción; vacío si ya se puede. */
export function queFaltaParaAbrirConteo(edicion: EdicionDeConteo, hoy: string = hoyEnIso()): string {
  if (!edicion.localidadId) return 'Elija la finca que va a contar.';
  if (!edicion.fecha) return 'Escriba la fecha del conteo.';
  if (edicion.fecha > hoy) return 'La fecha del conteo no puede ser futura: se cuenta lo que ya hay.';
  if (!edicion.responsable.trim()) return 'Escriba quién hace el conteo.';
  return '';
}

/** Lo que se manda al servidor, o `null` si todavía falta algo. */
export function datosDeConteo(edicion: EdicionDeConteo, hoy: string = hoyEnIso()): DatosDeConteo | null {
  if (queFaltaParaAbrirConteo(edicion, hoy) || !edicion.localidadId) return null;
  return {
    localidadId: edicion.localidadId,
    fecha: edicion.fecha,
    alcance: edicion.alcance,
    responsable: edicion.responsable.trim(),
    jornadaId: null,
    observaciones: textoONulo(edicion.observaciones),
  };
}
