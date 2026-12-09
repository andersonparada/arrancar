import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import type {
  DatosDeBaseNueva,
  DatosDeVersionNueva,
  UsoDeVersion,
  VersionDePlantillaConUso,
} from '../../servicios/tipos-de-plantillas-de-soporte';
import { conMedidasNumericas, copiaDelFormato } from '../formatos-de-cheque/ajustes-de-formato';
import { FORMA_DE_CLAVE } from './historia-de-plantillas';

/** Lo que muestra la ventana mientras soporte arma una versión nueva de una base. */
export interface EdicionDeVersion {
  abierta: boolean;
  clave: string;
  /** La última versión que soporte vio: si otra se publica antes, el servidor responde 409. */
  basadaEn: number;
  nombre: string;
  descripcion: string;
  motivo: string;
  formato: FormatoDeCheque | null;
  /** Quién usa la versión en la que se basa, para decir qué pasa al publicar. */
  uso: UsoDeVersion | null;
}

export const versionCerrada = (): EdicionDeVersion => ({
  abierta: false,
  clave: '',
  basadaEn: 0,
  nombre: '',
  descripcion: '',
  motivo: '',
  formato: null,
  uso: null,
});

/** Una versión nueva que parte de la vigente: mismo nombre, descripción y medidas; el motivo se escribe desde cero. */
export function edicionDeVersion(vigente: VersionDePlantillaConUso): EdicionDeVersion {
  return {
    abierta: true,
    clave: vigente.clave,
    basadaEn: vigente.numero,
    nombre: vigente.nombre,
    descripcion: vigente.descripcion,
    motivo: '',
    formato: copiaDelFormato(vigente.formato),
    uso: vigente.uso,
  };
}

/** Lo que se manda a publicar: textos sin espacios sobrantes y las medidas como números. */
export function datosDeVersion(edicion: EdicionDeVersion): DatosDeVersionNueva | null {
  if (!edicion.formato) return null;
  return {
    basadaEn: edicion.basadaEn,
    nombre: edicion.nombre.trim(),
    descripcion: edicion.descripcion.trim(),
    formato: conMedidasNumericas(edicion.formato) as unknown as Record<string, unknown>,
    motivo: edicion.motivo.trim(),
  };
}

/** La ventana de una base nueva. */
export interface EdicionDeBase {
  abierta: boolean;
  clave: string;
  nombre: string;
  descripcion: string;
  /** La base de la que copia las medidas; después se ajustan publicando una versión. */
  copiaDe: string | null;
}

export const baseCerrada = (): EdicionDeBase => ({
  abierta: false,
  clave: '',
  nombre: '',
  descripcion: '',
  copiaDe: null,
});

/** Los errores que se pueden ver sin ir al servidor (por campo); vacío si todo está bien. */
export function erroresDeBase(edicion: EdicionDeBase): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!FORMA_DE_CLAVE.test(edicion.clave.trim())) {
    errores.clave =
      'Use minúsculas, dígitos y «_», de 3 a 40 caracteres y empiece con una letra (por ejemplo, cheque_banco_x).';
  }
  if (!edicion.nombre.trim()) errores.nombre = 'Escriba el nombre.';
  if (!edicion.descripcion.trim()) errores.descripcion = 'Escriba la descripción.';
  if (!edicion.copiaDe) errores.copiaDe = 'Elija la base de la que copia las medidas.';
  return errores;
}

/** Lo que se manda para crear la base; `null` mientras falte la base de la que copia. */
export function datosDeBase(edicion: EdicionDeBase): DatosDeBaseNueva | null {
  if (!edicion.copiaDe) return null;
  return {
    clave: edicion.clave.trim(),
    nombre: edicion.nombre.trim(),
    descripcion: edicion.descripcion.trim(),
    copiaDe: edicion.copiaDe,
  };
}
