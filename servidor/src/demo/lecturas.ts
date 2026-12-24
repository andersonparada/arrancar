/** Lo que la comprobación lee del comercio, por las mismas rutas que las pantallas. */
import type { ClienteDeDemo } from './cliente.js';

const VENTAS = '/api/cuentas-por-cobrar';

export interface Movimiento {
  id: string;
  tipo: 'credito' | 'debito' | 'cheque';
  fecha: string;
  monto: string;
  conceptoNombre: string;
}

export const movimientos = async (dueno: ClienteDeDemo): Promise<Movimiento[]> =>
  (await dueno.get<{ filas: Movimiento[] }>('/api/bancos/movimientos/reporte')).filas;

export async function saldoEnLibros(dueno: ClienteDeDemo, fecha: string): Promise<string[]> {
  const ruta = `/api/bancos/saldos-por-cuenta?fecha=${fecha}`;
  const { cuentas } = await dueno.get<{ cuentas: { saldoEnLibros: string }[] }>(ruta);
  return cuentas.map(({ saldoEnLibros }) => saldoEnLibros);
}

export interface Contado {
  /** Lo vendido de contado en el período, venta por venta. */
  ventas: string[];
  /** El efectivo todavía guardado al final del período. */
  porDepositar: string;
}

export async function contadoDelPeriodo(dueno: ClienteDeDemo, desde: string, hasta: string): Promise<Contado> {
  const ruta = `${VENTAS}/reportes/cobrado-sin-caja-ni-banco?desde=${desde}&hasta=${hasta}`;
  const reporte = await dueno.get<{ contadoSinCaja: { ventas: { monto: string }[] }; valoresPorDepositar: string }>(
    ruta,
  );
  return { ventas: reporte.contadoSinCaja.ventas.map(({ monto }) => monto), porDepositar: reporte.valoresPorDepositar };
}

export interface ReporteDeVentas {
  totales: { clave: string; valor: string }[];
  secciones: { clave: string; filas: Record<string, unknown>[] }[];
}

export const reporteDeVentas = (dueno: ClienteDeDemo, ruta: string): Promise<ReporteDeVentas> =>
  dueno.get<ReporteDeVentas>(`${VENTAS}/reportes/${ruta}`);

export async function porCobrar(dueno: ClienteDeDemo, corte: string) {
  const antiguedad = await dueno.get<{ filas: { total: string }[] }>(`${VENTAS}/reportes/antiguedad?corte=${corte}`);
  const saldos = await dueno.get<{ filas: { porCobrar: string }[] }>(
    `${VENTAS}/reportes/saldos-por-cliente?corte=${corte}`,
  );
  return {
    antiguedad: antiguedad.filas.map(({ total }) => total),
    porCliente: saldos.filas.map((fila) => fila.porCobrar),
  };
}

export async function porPagar(dueno: ClienteDeDemo, corte: string): Promise<string> {
  const ruta = `/api/cuentas-por-pagar/reportes/saldos-por-proveedor?corte=${corte}`;
  return (await dueno.get<{ totales: { acreedores: { saldoNeto: string } } }>(ruta)).totales.acreedores.saldoNeto;
}

export interface FilaDeExistencia {
  esTotal: boolean;
  celdas: { codigo?: string; articulo: string; cantidad?: string; valor: string };
}

export async function existencias(dueno: ClienteDeDemo, corte: string): Promise<FilaDeExistencia[]> {
  const ruta = `/api/inventarios/reportes/existencias-valuadas?corte=${corte}`;
  return (await dueno.get<{ filas: FilaDeExistencia[] }>(ruta)).filas;
}

export interface DocumentoPorPagar {
  proveedorNombre: string;
  origen: string;
  estado: string;
  fechaEmision: string;
  total: string;
  retenciones: string;
  saldoAlInicio: string | null;
}

export const documentosPorPagar = async (dueno: ClienteDeDemo): Promise<DocumentoPorPagar[]> =>
  (await dueno.get<{ elementos: DocumentoPorPagar[] }>('/api/cuentas-por-pagar/documentos?estado=todos&limite=200'))
    .elementos;
