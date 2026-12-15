import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDelFaltante } from '../../servicios/conteos.api';

/** Cómo se da de baja un animal que faltó: extravío o robo, con el detalle (obligatorio en el robo). */
export interface EdicionDeFaltante {
  tipo: 'extravio' | 'robo' | null;
  detalle: string;
  observaciones: string;
}

export const OPCIONES_DE_FALTANTE: { valor: 'extravio' | 'robo'; texto: string }[] = [
  { valor: 'extravio', texto: 'Extravío (se perdió)' },
  { valor: 'robo', texto: 'Robo' },
];

export const faltanteNuevo = (): EdicionDeFaltante => ({ tipo: null, detalle: '', observaciones: '' });

/** Lo que falta para dar de baja, dicho como instrucción; vacío si ya se puede. */
export function queFaltaDelFaltante(edicion: EdicionDeFaltante): string {
  if (!edicion.tipo) return 'Elija cómo se perdió el animal.';
  return '';
}

/** Lo que se manda; sin detalle el servidor escribe «Faltante en el conteo del <fecha>». */
export function datosDelFaltante(animalId: string, edicion: EdicionDeFaltante): DatosDelFaltante | null {
  if (!edicion.tipo) return null;
  return {
    animalId,
    tipo: edicion.tipo,
    detalleDeCausa: textoONulo(edicion.detalle),
    observaciones: textoONulo(edicion.observaciones),
  };
}
