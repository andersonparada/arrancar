/** Con quién se carga la finca y lo que ya se creó en ella. */
import type { ClienteDeDemo } from '../cliente.js';
import type { Lote } from './datos.js';
import type { PlanDeLaFinca } from './plan.js';

export interface ActoresDeLaFinca {
  duena: ClienteDeDemo;
  oficina: ClienteDeDemo;
  caporal: ClienteDeDemo;
  /** Solo para lo que la aplicación reserva a soporte: la configuración de la empresa. */
  soporte: ClienteDeDemo;
  /** La de los usuarios de la demo: con ella la dueña autoriza como segunda persona. */
  contrasena: string;
}

export interface CatalogosDeLaFinca {
  empresaId: string;
  localidadId: string;
  cuentaBancariaId: string;
  bodegaId: string;
  /** Por código de artículo. */
  articulos: Map<string, string>;
  gasto: { insumos: string; servicios: string };
  egreso: { jornales: string; cuotas: string; prestaciones: string; iva: string };
  proveedores: { agroservicio: Proveedor; maquinaria: Proveedor; regante: Proveedor; tabacalero: Proveedor };
}

export interface Proveedor {
  id: string;
  nit: string;
}

export interface Siembras {
  /** El ciclo en curso de cada lote. */
  ciclos: Map<Lote, string>;
  /** Por nombre del rubro. */
  rubros: Map<string, string>;
  /** Tipos de labor de Cultivos, por nombre. */
  tipos: Map<string, string>;
}

export interface VentasDeLaFinca {
  cajaDirectaId: string;
  formaId: string;
  efectivoId: string;
  /** Por código de artículo. */
  productos: Map<string, string>;
  /** Por clave del comprador. */
  clientes: Map<string, string>;
}

export interface Cuadrilla {
  cuadrillaId: string;
  grupoDePagoId: string;
  /** Las fichas, en orden: los cuatro primeros cortan la papaya y el último riega. */
  jornaleros: string[];
  /** La forma de pago de cada labor, por nombre. */
  formas: Map<string, string>;
}

export interface Finca extends CatalogosDeLaFinca, Siembras {
  plan: PlanDeLaFinca;
  actores: ActoresDeLaFinca;
  ventas: VentasDeLaFinca;
  cuadrilla: Cuadrilla;
}
