import { CLAVES_DE_PLANTILLA } from '../../servicios/tipos-de-formatos-de-cheque';
import type {
  AccionDeVersion,
  PlantillaDeSoporte,
  ResumenDeVersion,
  UsoDeVersion,
} from '../../servicios/tipos-de-plantillas-de-soporte';

/** La misma forma que valida el servidor para la clave de una base nueva: minúsculas, dígitos y «_», de 3 a 40. */
export const FORMA_DE_CLAVE = /^[a-z][a-z0-9_]{2,39}$/;

/** Lo que el servidor deja como tope del motivo y de los textos que lee la cuenta. */
export const LIMITES = { nombre: 80, descripcion: 300, motivo: 300 } as const;

/** Lo que soporte debe saber antes de escribir el motivo (S-10): lo leen todas las cuentas. */
export const ADVERTENCIA_DEL_MOTIVO =
  'El motivo lo leen todas las cuentas de la instalación en su pantalla de formatos. No escriba nombres, datos de clientes ni nada interno.';

const TEXTOS_DE_ACCION: Record<AccionDeVersion, string> = {
  publicar: 'Publicada',
  inactivar: 'Inactivada',
  reactivar: 'Reactivada',
  de_fabrica: 'Vuelta a la de fábrica',
};

export const textoDeAccion = (accion: AccionDeVersion): string => TEXTOS_DE_ACCION[accion];

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

/** Cuánto se usa una versión, en una frase («2 cuentas, 3 formatos y 5 chequeras»); «Nadie la usa» si no hay uso. */
export function textoDeUso(uso: UsoDeVersion): string {
  if (uso.formatos === 0 && uso.chequeras === 0) return 'Nadie la usa';
  return [
    plural(uso.cuentas, 'cuenta', 'cuentas'),
    plural(uso.formatos, 'formato', 'formatos'),
    plural(uso.chequeras, 'chequera', 'chequeras'),
  ].join(', ');
}

/** El uso de toda la base: la suma del uso de todas sus versiones. */
export function usoDeLaBase(versiones: readonly { uso: UsoDeVersion }[]): UsoDeVersion {
  const suma: UsoDeVersion = { cuentas: 0, formatos: 0, chequeras: 0, formatosProbados: 0, chequerasProbadas: 0 };
  for (const { uso } of versiones) {
    suma.cuentas += uso.cuentas;
    suma.formatos += uso.formatos;
    suma.chequeras += uso.chequeras;
    suma.formatosProbados += uso.formatosProbados;
    suma.chequerasProbadas += uso.chequerasProbadas;
  }
  return suma;
}

/** Cuántos de los formatos y chequeras que la usan ya pasaron la prueba de alineación. */
export function textoDePruebas(uso: UsoDeVersion): string {
  const total = uso.formatos + uso.chequeras;
  if (total === 0) return 'Sin pruebas que cuidar';
  const probados = uso.formatosProbados + uso.chequerasProbadas;
  return `${probados} de ${total} ya probados`;
}

/** Las bases por el nombre de su última versión (sin distinguir mayúsculas ni tildes). */
export function ordenarBases(bases: readonly PlantillaDeSoporte[]): PlantillaDeSoporte[] {
  return [...bases].sort((a, b) => a.ultima.nombre.localeCompare(b.ultima.nombre, 'es', { sensitivity: 'base' }));
}

/** La historia con la versión más nueva primero. */
export function ordenarVersiones<T extends Pick<ResumenDeVersion, 'numero'>>(versiones: readonly T[]): T[] {
  return [...versiones].sort((a, b) => b.numero - a.numero);
}

/** Solo las cuatro bases de fábrica tienen una semilla a la que volver; el servidor rechaza las demás. */
export const tieneDeFabrica = (clave: string): boolean => (CLAVES_DE_PLANTILLA as readonly string[]).includes(clave);

/** Los pies de la ventana de motivo de cada acción de estado. */
export type AccionDeEstado = 'inactivar' | 'reactivar' | 'de-fabrica';

/** Lo que dice la confirmación antes de cambiar el estado de una base, con lo que pasa con quienes la usan. */
export function resumenDeEstado(accion: AccionDeEstado, nombre: string, uso: UsoDeVersion): string {
  if (accion === 'reactivar') {
    return `La base «${nombre}» volverá a ofrecerse a las cuentas. Se publica una versión más en la historia.`;
  }
  const usan = `${textoDeUso(uso)} la usan`;
  if (accion === 'inactivar') {
    const efecto = 'Las cuentas que ya la usan siguen imprimiendo con su versión; ya no se podrá elegir ni adoptar.';
    return `La base «${nombre}» dejará de ofrecerse a las cuentas. ${uso.chequeras + uso.formatos > 0 ? `Hoy: ${usan}. ` : ''}${efecto}`;
  }
  return `Se publica una versión nueva de «${nombre}» con las medidas de fábrica. Las cuentas no cambian solas: cada una la adopta y vuelve a probar. Hoy: ${textoDeUso(uso).toLowerCase()}.`;
}

/** El título de la ventana de motivo de cada acción. */
export const TITULOS_DE_ESTADO: Record<AccionDeEstado, { titulo: string; boton: string; exito: string }> = {
  inactivar: { titulo: 'Inactivar base', boton: 'Inactivar', exito: 'Base inactivada.' },
  reactivar: { titulo: 'Reactivar base', boton: 'Reactivar', exito: 'Base reactivada.' },
  'de-fabrica': {
    titulo: 'Volver a la de fábrica',
    boton: 'Publicar la de fábrica',
    exito: 'Versión de fábrica publicada.',
  },
};
