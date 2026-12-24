/** Las cifras del guion de la oficina, leídas con su contadora empresa por empresa. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from '../cliente.js';
import { Diferencias, sumar } from '../comparar.js';
import { retencionesDe } from '../oficina/comprobar-libros.js';
import { patrimonioAl, type Control } from '../oficina/comprobar-contabilidad.js';
import { cuadraturasAl, utilidadNeta } from '../oficina/lecturas.js';
import type { PlanDeLaOficina } from '../oficina/plan.js';
import { saldoEnLibros } from '../lecturas.js';

interface LibroDeVentas {
  resumen: { debitoFiscalDelPeriodo: string };
}

interface LibroDeCompras {
  resumen: { creditoFiscalDelPeriodo: string };
}

export interface ImpuestosDelMes {
  iva: number;
  retenciones: number;
  isr: number;
}

export async function impuestosDelMes(cliente: ClienteDeDemo, mes: string): Promise<ImpuestosDelMes> {
  const ventas = await cliente.get<LibroDeVentas>(`/api/libro-de-ventas/libro/${mes}`);
  const compras = await cliente.get<LibroDeCompras>(`/api/libro-de-compras/libro?periodo=${mes}`);
  const isr = await cliente.get<{ impuestoDelPagoDirecto: string }>(`/api/libro-de-ventas/isr-mensual/${mes}`);
  const control: Control = { cliente, diferencias: new Diferencias('hoja') };
  return {
    iva: aCentavos(ventas.resumen.debitoFiscalDelPeriodo) - aCentavos(compras.resumen.creditoFiscalDelPeriodo),
    retenciones: await retencionesDe(control, mes),
    isr: aCentavos(isr.impuestoDelPagoDirecto),
  };
}

export interface CierreDeEmpresa {
  banco: number;
  resultado: number;
  patrimonio: number;
  /** El patrimonio con la fecha de hoy, que es la que abre el balance. */
  patrimonioHoy: number;
}

export async function cierreDe(cliente: ClienteDeDemo, plan: PlanDeLaOficina): Promise<CierreDeEmpresa> {
  const { hasta } = plan.meses[plan.meses.length - 1]!;
  const control: Control = { cliente, diferencias: new Diferencias('hoja') };
  return {
    banco: sumar(await saldoEnLibros(cliente, plan.dia)),
    resultado: await utilidadNeta(cliente, plan.fechaDeInicio, hasta),
    patrimonio: await patrimonioAl(control, hasta),
    patrimonioHoy: await patrimonioAl(control, plan.dia),
  };
}

export interface Comparada {
  cuenta: string;
  auxiliares: string;
  mayor: string;
}

export interface RevisionDeA {
  planilla: number;
  /** `4-2026`: la ordinaria del último mes, como la nombra Planilla. */
  numeroDePlanilla: string;
  diferencias: number;
  comparadas: Comparada[];
  dteSinRegistrar: number;
  /** El nombre del proveedor individual que alquila: su documento se registra en vivo. */
  arrendante: string;
  firmantes: { representante: string | null; contador: string | null };
}

export async function revisionDeA(cliente: ClienteDeDemo, plan: PlanDeLaOficina): Promise<RevisionDeA> {
  const { desde, hasta } = plan.meses[plan.meses.length - 1]!;
  const planillas =
    await cliente.get<{ id: string; numero: number; anio: number; complementaA: string | null; desde: string }[]>(
      '/api/planilla/planillas',
    );
  const { id, numero, anio } = planillas.find((una) => una.complementaA === null && una.desde === desde)!;
  const recibos = await cliente.get<{ neto: string }[]>(`/api/planilla/planillas/${id}/recibos`);
  const reporte = await cuadraturasAl(cliente, hasta);
  const pendientes = await cliente.get<{ total: number }>('/api/libro-de-compras/dte-recibidos?estado=pendiente');
  const balance = `/api/contabilidad/reportes/balance-general?corte=${hasta}`;
  const { firmantes } = await cliente.get<{ firmantes: RevisionDeA['firmantes'] }>(balance);
  const proveedores = await cliente.get<{ nombreMostrar: string; tipo: string }[]>('/api/terceros?papel=proveedor');
  return {
    arrendante: proveedores.find(({ tipo }) => tipo === 'individual')!.nombreMostrar,
    firmantes,
    numeroDePlanilla: `${numero}-${anio}`,
    comparadas: reporte.comparadas,
    planilla: sumar(recibos.map(({ neto }) => neto)),
    diferencias: reporte.diferencias.length,
    dteSinRegistrar: pendientes.total,
  };
}
