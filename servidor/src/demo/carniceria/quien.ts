/** Con qué se carga la carnicería y lo que ya se creó en ella. */
import type { ClienteDeDemo } from '../cliente.js';
import type { CategoriaDeLaCarniceria, ClaveDeReceta, CodigoDeArticulo } from './datos.js';

export interface ActoresDeLaCarniceria {
  /** El dueño nombrado de esta empresa: ve costos y aprueba. */
  dueno: ClienteDeDemo;
  /** Quien corta: anota los despieces sin ver dinero. */
  corte: ClienteDeDemo;
  cajera: ClienteDeDemo;
  /** Solo para lo que la aplicación reserva a soporte: nombrar al dueño y la configuración. */
  soporte: ClienteDeDemo;
}

export interface CatalogosDeLaCarniceria {
  empresaId: string;
  cuentaBancariaId: string;
  bodegaId: string;
  categorias: Record<CategoriaDeLaCarniceria, string>;
  articulos: Record<CodigoDeArticulo, string>;
  libraId: string;
  gasto: { canal: string; insumos: string };
  conceptoDeVentaId: string;
  proveedores: { canales: { id: string; nit: string }; insumos: { id: string; nit: string } };
  comedorId: string;
}

export interface Carniceria extends CatalogosDeLaCarniceria {
  actores: ActoresDeLaCarniceria;
  ventas: {
    cajaDirectaId: string;
    formaId: string;
    efectivoId: string;
    productos: Partial<Record<CodigoDeArticulo, string>>;
  };
  recetas: Record<ClaveDeReceta, { id: string; renglonId: string }>;
}
