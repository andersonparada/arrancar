import { readFileSync } from 'node:fs';
import type { RegistroModulos } from '../../modulos-sistema/registro-modulos.js';
import type { ValoresDeInstalacion } from '../aplicacion/puertos/catalogo-de-variables.js';

/**
 * Claves que se borraron del sistema: si el archivo de una instalación todavía las trae, se ignoran en vez de impedir
 * el arranque. Se agrega aquí la clave de cada configuración que se borre del todo.
 */
export const CLAVES_RETIRADAS: ReadonlySet<string> = new Set(['planilla.finiquito.vacaciones_con_minimo_de_dias']);

/**
 * El archivo JSON de configuración de este servidor (`{ "clave": valor }`). Se
 * carga una vez al arrancar; sin archivo, el nivel de instalación queda vacío.
 */
export class ArchivoDeInstalacion implements ValoresDeInstalacion {
  private valores: Readonly<Record<string, unknown>> = {};

  /**
   * @throws Error si el archivo no es un objeto JSON, si una clave no existe, si
   *   alguna variable no admite el nivel de instalación o si un valor no cumple su esquema.
   */
  cargar(ruta: string | undefined, registro: RegistroModulos): void {
    if (!ruta) {
      this.valores = {};
      return;
    }
    const contenido = JSON.parse(readFileSync(ruta, 'utf8')) as unknown;
    if (typeof contenido !== 'object' || contenido === null || Array.isArray(contenido)) {
      throw new Error(`${ruta} debe contener un objeto JSON { "clave": valor }.`);
    }
    const vigentes = Object.entries(contenido).filter(([clave]) => !CLAVES_RETIRADAS.has(clave));
    exigirClavesDeInstalacion(ruta, registro, vigentes);
    for (const entrada of vigentes) validarEntrada(ruta, registro, entrada);
    this.valores = Object.freeze(Object.fromEntries(vigentes));
  }

  valor(clave: string): unknown {
    return this.valores[clave];
  }
}

/** Nombra de una vez todas las claves que ya no se fijan en el archivo, para quitarlas sin ir de una en una. */
function exigirClavesDeInstalacion(ruta: string, registro: RegistroModulos, entradas: [string, unknown][]): void {
  const sobran = entradas
    .map(([clave]) => clave)
    .filter((clave) => registro.definicionConfiguracion(clave)?.niveles.includes('instalacion') === false);
  if (sobran.length === 0) return;
  const claves = sobran.map((clave) => `"${clave}"`).join(', ');
  throw new Error(
    `${ruta}: quite del archivo ${claves}. No se puede fijar a nivel de instalación: se fija por empresa en Configuración.`,
  );
}

function validarEntrada(ruta: string, registro: RegistroModulos, [clave, valor]: [string, unknown]): void {
  const definicion = registro.definicionConfiguracion(clave);
  if (!definicion) throw new Error(`${ruta}: la configuración "${clave}" no existe.`);
  if (!definicion.esquema.safeParse(valor).success) {
    throw new Error(`${ruta}: el valor de "${clave}" no es válido.`);
  }
}

export const archivoDeInstalacion = new ArchivoDeInstalacion();
