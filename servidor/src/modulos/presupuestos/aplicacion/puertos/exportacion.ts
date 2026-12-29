import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { LibroDeContraReal } from '../exportacion/hoja-de-contra-real.js';

/** El nombre y el NIT que encabezan el Excel. */
export interface IdentidadDeLaEmpresa {
  datos(operador: Operador): Promise<{ nombre: string; nit: string | null }>;
}

export interface EscritorDeContraReal {
  escribir(libro: LibroDeContraReal): Promise<Buffer>;
}
