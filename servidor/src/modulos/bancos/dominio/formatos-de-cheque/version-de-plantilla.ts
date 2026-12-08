import { DatoInvalido } from '../../../core/compartido/dominio/errores.js';
import type { ClaveDePlantilla } from './clave-de-plantilla.js';
import { huellaDelFormato } from './huella-del-formato.js';
import type { FormatoDeCheque } from './tipos.js';

export type AccionDeVersion = 'publicar' | 'inactivar' | 'reactivar';

/** Una versión de una base de cheque de la instalación, tal como está guardada (`diseno-impresion-de-cheques.md` §13.3). */
export interface VersionDePlantilla {
  clave: ClaveDePlantilla;
  numero: number;
  accion: AccionDeVersion;
  nombre: string;
  descripcion: string;
  formato: FormatoDeCheque;
  huella: string;
  activa: boolean;
  /** Qué se movió y por qué: lo leen todas las cuentas. Nulo solo en la versión 1. */
  motivo: string | null;
  creadaEn: Date;
  /** Quién la publicó (lo impone la base); nulo solo en la semilla. */
  creadaPor: string | null;
}

/** Lo que se agrega: la autoría y la fecha las impone la base. */
export type NuevaVersionDePlantilla = Omit<VersionDePlantilla, 'creadaEn' | 'creadaPor'>;

/** Lo que escribe soporte al publicar. */
export interface DatosDeLaVersion {
  nombre: string;
  descripcion: string;
  formato: FormatoDeCheque;
}

const LIMITES = { nombre: 80, descripcion: 300, motivo: 300 } as const;

export class TextoDePlantillaInvalido extends DatoInvalido {
  readonly codigo = 'texto_de_plantilla_invalido';

  constructor(campo: keyof typeof LIMITES) {
    super(`Escriba el ${campo} de la plantilla (hasta ${LIMITES[campo]} caracteres).`, { campo });
  }
}

/** @throws TextoDePlantillaInvalido si el texto queda vacío o pasa del máximo. */
function texto(valor: string, campo: keyof typeof LIMITES): string {
  const limpio = valor.trim();
  if (limpio.length === 0 || limpio.length > LIMITES[campo]) throw new TextoDePlantillaInvalido(campo);
  return limpio;
}

function datosLimpios({ nombre, descripcion, formato }: DatosDeLaVersion) {
  return { nombre: texto(nombre, 'nombre'), descripcion: texto(descripcion, 'descripcion'), formato };
}

/** La versión 1 de una base nueva: sin motivo. */
export function primeraVersion(clave: ClaveDePlantilla, datos: DatosDeLaVersion): NuevaVersionDePlantilla {
  const limpios = datosLimpios(datos);
  return {
    clave,
    numero: 1,
    accion: 'publicar',
    ...limpios,
    huella: huellaDelFormato(limpios.formato),
    activa: true,
    motivo: null,
  };
}

/** La versión siguiente a `anterior` con un formato y textos nuevos. */
export function versionPublicada(
  anterior: VersionDePlantilla,
  datos: DatosDeLaVersion & { motivo: string },
): NuevaVersionDePlantilla {
  const limpios = datosLimpios(datos);
  return {
    clave: anterior.clave,
    numero: anterior.numero + 1,
    accion: 'publicar',
    ...limpios,
    huella: huellaDelFormato(limpios.formato),
    activa: true,
    motivo: texto(datos.motivo, 'motivo'),
  };
}

/** Inactivar o reactivar: una versión más que copia el formato, los textos y la huella de la anterior. */
export function versionConEstado(
  anterior: VersionDePlantilla,
  cambio: { activa: boolean; motivo: string },
): NuevaVersionDePlantilla {
  const { clave, nombre, descripcion, formato, huella } = anterior;
  return {
    clave,
    numero: anterior.numero + 1,
    accion: cambio.activa ? 'reactivar' : 'inactivar',
    nombre,
    descripcion,
    formato,
    huella,
    activa: cambio.activa,
    motivo: texto(cambio.motivo, 'motivo'),
  };
}
