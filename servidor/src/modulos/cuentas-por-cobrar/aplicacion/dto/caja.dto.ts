import type { ClaseDeCaja } from '../../dominio/caja.js';

/** Caja tal como la ve el usuario en pantalla. */
export interface CajaDto {
  id: string;
  nombre: string;
  clase: ClaseDeCaja;
  localidadId: string | null;
  /** Solo para mostrar y exportar; viene de la localidad que el usuario ve. */
  localidadNombre: string | null;
  bodegaId: string | null;
  /** Solo para mostrar; viene de la bodega que el usuario ve. */
  bodegaNombre: string | null;
  activa: boolean;
}

/** Lo que se recibe para registrar o cambiar una caja, ya validado en su forma. */
export type SolicitudDeCaja = Omit<CajaDto, 'id' | 'clase' | 'localidadNombre' | 'bodegaNombre'>;
