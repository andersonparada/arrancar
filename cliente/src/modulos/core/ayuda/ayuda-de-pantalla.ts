import { cumpleModulos } from '../acceso/requisito-de-modulos';
import type { AyudaDePantalla, RequisitoDeAyuda, RutaInterna } from '../tipos';
import { entradaDeGlosario } from './glosario';

/** Lo que dice el contacto de soporte cuando soporte todavía no lo ha configurado. */
export const CONTACTO_POR_OMISION = 'Comuníquese con quien le vendió el servicio';

/**
 * Una ruta es interna si empieza con `/` y no con `//` ni `/\`, y no tiene espacios, caracteres de control ni
 * de formato (como los bidireccionales) en ninguna parte: así nunca lleva a otro sitio (S-9, CWE-601).
 */
export function esRutaInterna(ruta: string | undefined): ruta is RutaInterna {
  return typeof ruta === 'string' && /^\/(?![/\\])[^\s\p{Cc}\p{Cf}]*$/u.test(ruta);
}

/** Cómo llegar a soporte: «Soporte: <contacto>» si soporte lo configuró; si no, a quién acudir. Nunca queda vacío. */
export const contactoDeSoporte = (configurado: string | null | undefined): string => {
  const contacto = configurado?.trim();
  return contacto ? `Soporte: ${contacto}` : CONTACTO_POR_OMISION;
};

/** Lo que dice el enlace de un requisito: su destino, no un «Ir allí» igual para todos. */
export const textoDelEnlace = (destino: string | undefined): string => (destino ? `Ir a ${destino}` : 'Abrir');

/** Lo que el usuario puede hacer: viene de la sesión. */
export interface CapacidadesDelUsuario {
  puede: (permiso: string) => boolean;
  moduloActivo: (clave: string) => boolean;
}

/** Un requisito listo para mostrar: con enlace solo si el usuario puede abrir su destino. */
export interface RequisitoResuelto {
  texto: string;
  ruta?: RutaInterna;
  destino?: string;
  /** A quién pedirlo cuando no hay enlace. */
  pedirA?: 'cuenta' | 'soporte';
}

/** Dónde se pide algo que el usuario no puede hacer por sí mismo. */
export const FRASE_DE_QUIEN: Record<'cuenta' | 'soporte', string> = {
  cuenta: 'Pídalo a quien administra la cuenta.',
  soporte: 'Esto lo activa soporte.',
};

/** La frase completa de a quién pedirlo; con soporte, añade cómo comunicarse con él (`configurado` es el de la sesión). */
export const fraseDeQuien = (quien: 'cuenta' | 'soporte', configurado: string | null | undefined): string =>
  quien === 'soporte' ? `${FRASE_DE_QUIEN.soporte} ${contactoDeSoporte(configurado)}` : FRASE_DE_QUIEN.cuenta;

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
    if (puedeAbrir(requisito, capacidades))
      return { texto: requisito.texto, ruta: requisito.ruta, destino: requisito.destino };
    const apagado = requisito.modulo !== undefined && !capacidades.moduloActivo(requisito.modulo);
    return { texto: requisito.texto, pedirA: requisito.quien ?? (apagado ? 'soporte' : 'cuenta') };
  });
}

/** La ayuda sin las preguntas ni las palabras que piden un módulo apagado. */
export function ayudaSegunModulos(ayuda: AyudaDePantalla, moduloActivo: (clave: string) => boolean): AyudaDePantalla {
  return {
    ...ayuda,
    preguntas: ayuda.preguntas?.filter((pregunta) => cumpleModulos(pregunta, moduloActivo)),
    terminos: ayuda.terminos?.filter((clave) => cumpleModulos(entradaDeGlosario(clave), moduloActivo)),
  };
}
