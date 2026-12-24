/** Las cifras del guion del comercio, leídas con su propietario por las rutas de las pantallas. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from '../cliente.js';
import { sumar } from '../comparar.js';
import type { PlanDelComercio } from '../comercio/plan.js';
import * as leer from '../lecturas.js';

export interface Producto {
  producto: string;
  margen: string;
}

export interface Deudor {
  clienteNombre: string;
  porCobrar: string;
}

export interface CifrasDeLaHoja {
  deudores: Deudor[];
  productos: Producto[];
  porCobrar: number;
  porPagar: number;
  banco: number;
  guardado: number;
  /** `null`: la pantalla no dio el total. */
  existencia: number | null;
  nitDelProveedor: string;
}

async function margenesDe(dueno: ClienteDeDemo, { fechaDeInicio, dia }: PlanDelComercio): Promise<Producto[]> {
  const { secciones } = await leer.reporteDeVentas(dueno, `ventas-por-producto?desde=${fechaDeInicio}&hasta=${dia}`);
  return (secciones[0]?.filas ?? []) as unknown as Producto[];
}

async function deudoresDe(dueno: ClienteDeDemo, dia: string): Promise<Deudor[]> {
  const ruta = `/api/cuentas-por-cobrar/reportes/saldos-por-cliente?corte=${dia}`;
  return (await dueno.get<{ filas: Deudor[] }>(ruta)).filas;
}

async function existenciaDe(dueno: ClienteDeDemo, dia: string): Promise<number | null> {
  const filas = await leer.existencias(dueno, dia);
  const total = filas.find(({ celdas }) => celdas.articulo === 'Total general');
  return total ? aCentavos(total.celdas.valor) : null;
}

async function nitDe(dueno: ClienteDeDemo, proveedor: string): Promise<string> {
  const lista = await dueno.get<{ nombreMostrar: string; nit: string }[]>('/api/terceros?papel=proveedor');
  return lista.find(({ nombreMostrar }) => nombreMostrar.startsWith(proveedor))!.nit;
}

export async function cifrasDelGuion(dueno: ClienteDeDemo, plan: PlanDelComercio): Promise<CifrasDeLaHoja> {
  const contado = await leer.contadoDelPeriodo(dueno, plan.fechaDeInicio, plan.dia);
  const deudores = await deudoresDe(dueno, plan.dia);
  return {
    deudores,
    productos: await margenesDe(dueno, plan),
    porCobrar: sumar(deudores.map(({ porCobrar }) => porCobrar)),
    porPagar: aCentavos(await leer.porPagar(dueno, plan.dia)),
    banco: sumar(await leer.saldoEnLibros(dueno, plan.dia)),
    guardado: aCentavos(contado.porDepositar),
    existencia: await existenciaDe(dueno, plan.dia),
    nitDelProveedor: await nitDe(dueno, 'Distribuidora'),
  };
}
