import type { RequisitoDeAyuda, RutaInterna } from '../tipos';

/** Lo que dice el contacto de soporte cuando soporte todavía no lo ha configurado. */
export const CONTACTO_POR_OMISION = 'Comuníquese con quien le vendió el servicio';

/** Una ruta es interna si empieza con `/` y no con `//` ni `/\`: así nunca lleva a otro sitio (S-9). */
export function esRutaInterna(ruta: string | undefined): ruta is RutaInterna {
  return typeof ruta === 'string' && /^\/(?![/\\])/.test(ruta);
}

/** El contacto de soporte para mostrar: el configurado, o el texto por omisión si está vacío. */
export const contactoDeSoporte = (configurado: string | null | undefined): string =>
  configurado?.trim() || CONTACTO_POR_OMISION;

/** Lo que el usuario puede hacer: viene de la sesión. */
export interface CapacidadesDelUsuario {
  puede: (permiso: string) => boolean;
  moduloActivo: (clave: string) => boolean;
}

/** Un requisito listo para mostrar: con enlace solo si el usuario puede abrir su destino. */
export interface RequisitoResuelto {
  texto: string;
  ruta?: RutaInterna;
  /** A quién pedirlo cuando no hay enlace. */
  pedirA?: 'cuenta' | 'soporte';
}

/** Dónde se pide algo que el usuario no puede hacer por sí mismo. */
export const FRASE_DE_QUIEN: Record<'cuenta' | 'soporte', string> = {
  cuenta: 'Pídalo a quien administra la cuenta.',
  soporte: 'Esto lo activa soporte.',
};

function puedeAbrir(requisito: RequisitoDeAyuda, capacidades: CapacidadesDelUsuario): boolean {
  if (requisito.modulo && !capacidades.moduloActivo(requisito.modulo)) return false;
  return !requisito.permiso || capacidades.puede(requisito.permiso);
}

/**
 * Decide qué se ve de «Antes de empezar». Sin ruta, o con una ruta que no es interna (error del archivo de ayuda,
 * S-9), solo se muestra el texto: ni enlace ni «Pídalo a…». Con ruta interna, el enlace sale si el usuario puede
 * abrir la pantalla; si no, se pide a `quien`, o por omisión a soporte si el módulo está apagado y a quien
 * administra la cuenta si solo falta el permiso.
 */
export function resolverRequisitos(
  requisitos: RequisitoDeAyuda[] | undefined,
  capacidades: CapacidadesDelUsuario,
): RequisitoResuelto[] {
  return (requisitos ?? []).map((requisito) => {
    if (!esRutaInterna(requisito.ruta)) return { texto: requisito.texto };
    if (puedeAbrir(requisito, capacidades)) return { texto: requisito.texto, ruta: requisito.ruta };
    const apagado = requisito.modulo !== undefined && !capacidades.moduloActivo(requisito.modulo);
    return { texto: requisito.texto, pedirA: requisito.quien ?? (apagado ? 'soporte' : 'cuenta') };
  });
}
