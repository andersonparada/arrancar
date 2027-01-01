/** Lo que se trabaja para obtener, o lo que sale solo y vale poco: hueso, sebo, suero. */
export type ClaseDeProducto = 'principal' | 'subproducto';

export type OrigenDelPrecio = 'ventas' | 'receta';

export const MAXIMO_DE_PRODUCTOS = 50;

/** Algo que suele salir de una receta que da varios productos. */
export interface ProductoDeVersion {
  articuloId: string;
  unidadId: string;
  clase: ClaseDeProducto;
  /** Por unidad base, como se cobra. Nulo mientras no lo escriba quien ve costos; publicar lo exige. */
  precioDeReferencia: string | null;
  /** En régimen general el precio lleva IVA, salvo que se diga que no. */
  sinIva: boolean;
  /** El precio de Ventas no se toma: vale siempre el de la receta. */
  usarSiemprePrecio: boolean;
  diasDeVida: number | null;
}
