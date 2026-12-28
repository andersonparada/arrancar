import type { CopiaCifrada } from '../../dominio/copia-cifrada.js';

export interface Tramo {
  desde: number;
  longitud: number;
}

/** La carpeta de lo ya cifrado; solo se lee. */
export interface OrigenDeCopias {
  /** Falla si la carpeta no está disponible: un disco sin montar no es «nada pendiente». */
  listar(): Promise<CopiaCifrada[]>;
  leer(ruta: string, tramo: Tramo): Promise<Buffer>;
  /** La firma que va al lado de la copia, o `null` si no tiene. */
  firmaDe(ruta: string): Promise<Buffer | null>;
}
