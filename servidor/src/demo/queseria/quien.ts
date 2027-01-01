/** Con qué se carga la quesería y lo que ya se creó en ella. */
import type { ClienteDeDemo } from '../cliente.js';
import type { CodigoDeArticulo, CodigoDeProducto } from './datos.js';

export interface ActoresDeLaQueseria {
  duena: ClienteDeDemo;
  /** Solo para lo que la aplicación reserva a soporte: la configuración de la empresa. */
  soporte: ClienteDeDemo;
}

export interface CatalogosDeLaQueseria {
  empresaId: string;
  cuentaBancariaId: string;
  bodegaId: string;
  articulos: Record<CodigoDeArticulo, string>;
  unidades: { litro: string; libra: string };
  gasto: { leche: string; insumos: string };
  conceptoDeVentaId: string;
  proveedores: { leche: { id: string; nit: string }; insumos: { id: string; nit: string } };
  clientes: [string, string];
}

export interface Queseria extends CatalogosDeLaQueseria {
  actores: ActoresDeLaQueseria;
  ventas: { cajaDirectaId: string; formaId: string; efectivoId: string; productos: Record<CodigoDeProducto, string> };
  receta: { id: string; renglonId: string };
}
