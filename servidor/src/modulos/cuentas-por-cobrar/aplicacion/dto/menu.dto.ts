import type { DatosDeMenu } from '../../dominio/menu-del-dia.js';

export type SolicitudDeMenu = DatosDeMenu;

export interface RenglonDeMenuDto {
  productoId: string;
  producto: string;
  /** El precio del producto. */
  precio: string;
  precioDelDia: string | null;
  cupo: number | null;
}

export interface MenuDto {
  id: string;
  fecha: string;
  nombre: string;
  activo: boolean;
  renglones: RenglonDeMenuDto[];
}

/** Un producto tal como lo ve quien arma el menú: sin costos, existencias ni cajas. */
export interface ProductoParaElMenuDto {
  id: string;
  nombre: string;
  precio: string;
  activo: boolean;
}

/** Lo que el mostrador ofrece hoy: el precio que se cobrará y cuánto queda del cupo. */
export interface MenuDelMostradorDto {
  id: string;
  nombre: string;
  renglones: { productoId: string; precio: string; cupo: number | null; queda: number | null }[];
}
