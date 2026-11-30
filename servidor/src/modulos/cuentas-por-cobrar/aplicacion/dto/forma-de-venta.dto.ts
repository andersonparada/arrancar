import type { FormaEnCaja, PlantillaDeComprobante, TituloDeComprobante } from '../../dominio/forma-de-venta.js';

/** Una numeración de la forma, para listarlas junto a ella. */
export interface NumeracionDeFormaDto {
  id: string;
  nombre: string;
  prefijo: string;
  cajaId: string | null;
  activa: boolean;
}

/** Forma de venta tal como la ve el usuario en pantalla. Por ahora todas son de control (sin FEL). */
export interface FormaDeVentaDto {
  id: string;
  nombre: string;
  activa: boolean;
  clase: 'control';
  tituloDelComprobante: TituloDeComprobante;
  plantilla: PlantillaDeComprobante;
  admiteCredito: boolean;
  aplicaATodasLasCajas: boolean;
  aplicaATodosLosUsuarios: boolean;
  /** Las cajas con fila propia: las que la ofrecen si no es de todas, y en las que es la predeterminada. */
  cajas: FormaEnCaja[];
  usuarios: string[];
  /** El prefijo de su numeración general (sin caja), si la tiene activa. */
  prefijo: string | null;
  numeraciones: NumeracionDeFormaDto[];
}

/** Lo que se recibe para cambiar una forma, ya validado en su forma. */
export type SolicitudDeForma = Omit<FormaDeVentaDto, 'id' | 'clase' | 'prefijo' | 'numeraciones'>;

/** Para crearla se escribe también el prefijo de su numeración general, que nace con ella. */
export interface SolicitudDeFormaNueva extends SolicitudDeForma {
  prefijo: string;
}
