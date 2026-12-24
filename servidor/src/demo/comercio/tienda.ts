/** Con qué se carga el comercio y lo que ya se creó en él. */
import type { ClienteDeDemo } from '../cliente.js';
import { deCentavos } from '../../modulos/core/compartido/dominio/centavos.js';

export interface Creado {
  id: string;
}

/** Los usuarios que actúan en la carga. */
export interface ActoresDelComercio {
  dueno: ClienteDeDemo;
  cajera: ClienteDeDemo;
  /** Solo para lo que la aplicación reserva a soporte: la configuración de la empresa. */
  soporte: ClienteDeDemo;
}

export interface Catalogos {
  empresaId: string;
  cuentaBancariaId: string;
  bodegaId: string;
  /** Por código de artículo. */
  articulos: Map<string, string>;
  /** Conceptos de gasto del Libro de compras. */
  gasto: { mercaderia: string; alquiler: string; luz: string };
  conceptoDeServicioId: string;
  /** Conceptos de Bancos de lo que no pasa por Cuentas por pagar. */
  egreso: { sueldos: string; cuotas: string; aguinaldo: string };
}

export interface Proveedor {
  id: string;
  nit: string;
}

export interface Terceros {
  proveedores: { mercaderia: Proveedor; arrendante: Proveedor; electrica: Proveedor };
  alCredito: [string, string];
  deServicio: [string, string, string];
}

export interface VentasDelComercio {
  cajaDirectaId: string;
  formaId: string;
  efectivoId: string;
  /** Por código de artículo. */
  productos: Map<string, string>;
}

export interface Tienda extends Catalogos {
  actores: ActoresDelComercio;
  terceros: Terceros;
  ventas: VentasDelComercio;
}

export const q = deCentavos;

/** Crea y devuelve el identificador. */
export async function crear(cliente: ClienteDeDemo, ruta: string, cuerpo: object): Promise<string> {
  return (await cliente.post<Creado>(ruta, cuerpo)).id;
}
