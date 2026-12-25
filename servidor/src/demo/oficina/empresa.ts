/** Con qué se carga una empresa de la oficina y lo que ya se creó en ella. */
import type { ClienteDeDemo } from '../cliente.js';
import type { EmpresaDeLaOficina } from './datos.js';
import type { PlanDeLaOficina } from './plan.js';

export interface ActoresDeLaOficina {
  contadora: ClienteDeDemo;
  auxiliar: ClienteDeDemo;
}

export interface Proveedor {
  id: string;
  nit: string;
}

export interface Cliente {
  /** El de su ficha de cliente (Libro de ventas). */
  id: string;
  /** El de la persona: el que llevan las notas de Bancos y la contabilidad. */
  terceroId: string;
  nombre: string;
}

export interface CatalogosDeLaOficina {
  cuentaBancariaId: string;
  /** Conceptos de gasto del Libro de compras, por nombre. */
  gasto: Map<string, string>;
  /** Conceptos de Bancos de lo que no pasa por Cuentas por pagar, por nombre. */
  bancos: Map<string, string>;
  conceptoDeIngresoId: string;
  proveedores: Record<'arrendante' | 'suministros' | 'servicios', Proveedor>;
  clientes: Cliente[];
}

export interface Libros extends CatalogosDeLaOficina {
  id: string;
  empresa: EmpresaDeLaOficina;
  plan: PlanDeLaOficina;
  /** Quien registra lo de todos los días: la auxiliar donde entra; en B, la contadora. */
  registra: ClienteDeDemo;
  contadora: ClienteDeDemo;
}

export async function activar(cliente: ClienteDeDemo, empresaId: string): Promise<void> {
  await cliente.put('/api/sesion/empresa-activa', { empresaId });
}
