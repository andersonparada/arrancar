/** Las cifras del guion de la finca, leídas con su dueña por las rutas de las pantallas. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from '../cliente.js';
import { sumar } from '../comparar.js';
import { CAJAS_DE_UN_CORTE } from '../finca/datos.js';
import type { PlanDeLaFinca } from '../finca/plan.js';
import { condicionVigente, type Condicion } from './condicion.js';
import { recibosDe } from '../finca/planillas.js';
import * as leer from '../lecturas.js';

interface Rentabilidad {
  filas: Record<'ciclo' | 'ingresos' | 'costoVendido' | 'ajusteVendido' | 'deterioroVendido' | 'margen', string>[];
}

export interface GananciaDeM1 {
  quintales: number;
  costo: number;
  venta: number;
  ganancia: number;
}

export async function gananciaDeM1(duena: ClienteDeDemo, plan: PlanDeLaFinca): Promise<GananciaDeM1> {
  const periodo = `desde=${plan.inicio}&hasta=${plan.dia}`;
  const { filas } = await duena.get<Rentabilidad>(`/api/cultivos/reportes/rentabilidad?${periodo}`);
  const fila = filas.find(({ ciclo }) => ciclo === 'M-1')!;
  const cosechas =
    await duena.get<{ cicloCodigo: string; renglones: { cantidad: string }[] }[]>('/api/cultivos/cosechas');
  const quintales = cosechas
    .filter(({ cicloCodigo }) => cicloCodigo === 'M-1')
    .flatMap(({ renglones }) => renglones)
    .reduce((suma, { cantidad }) => suma + Number(cantidad), 0);
  const costo = sumar([fila.costoVendido, fila.ajusteVendido, fila.deterioroVendido]);
  return { quintales, costo, venta: aCentavos(fila.ingresos), ganancia: aCentavos(fila.margen) };
}

/** Lo que del estimado es salario y bonificación, en centavos: de ellos sale cuánto lo sube un día más. */
export interface EstimadoPendiente {
  salarial: number;
  bonificacion: number;
}

export interface CostoDeT1 {
  pendiente: EstimadoPendiente;
  registrado: number;
  /** `null`: no se pudo estimar. */
  estimado: number | null;
  total: number | null;
}

export async function costoDeT1(duena: ClienteDeDemo): Promise<CostoDeT1> {
  const ciclos = await duena.get<{ id: string; codigo: string }[]>('/api/cultivos/ciclos');
  const id = ciclos.find(({ codigo }) => codigo === 'T-1')!.id;
  const { costoReal, manoDeObraEstimada } = await duena.get<{
    costoReal: string;
    manoDeObraEstimada: {
      salarial: string;
      bonificacion: string;
      total: string | null;
      totalConLoEstimado: string | null;
    } | null;
  }>(`/api/cultivos/ciclos/${id}/costos`);
  const centavos = (monto: string | null | undefined) => (monto ? aCentavos(monto) : null);
  return {
    pendiente: {
      salarial: centavos(manoDeObraEstimada?.salarial) ?? 0,
      bonificacion: centavos(manoDeObraEstimada?.bonificacion) ?? 0,
    },
    registrado: aCentavos(costoReal),
    estimado: centavos(manoDeObraEstimada?.total),
    // Sin nada que estimar, el total es lo registrado.
    total: centavos(manoDeObraEstimada ? manoDeObraEstimada.totalConLoEstimado : costoReal),
  };
}

export interface Nomina {
  jornaleros: number;
  /** El jornal de la primera ficha, como está en su condición vigente; `null` si no tiene. */
  jornal: number | null;
  /** La semana calculada que se aprueba en vivo; `null` si no hay. */
  semana: { numero: number; anio: number; desde: string; hasta: string; neto: number } | null;
  /** El lunes de la semana más reciente que paga un asueto. */
  semanaConAsueto: string | null;
}

interface Semana {
  id: string;
  numero: number;
  anio: number;
  desde: string;
  hasta: string;
  estado: string;
  totalNeto: string;
}

async function semanaConAsuetoDe(duena: ClienteDeDemo, planillas: Semana[]): Promise<string | null> {
  for (const { id, desde } of [...planillas].sort((a, b) => b.desde.localeCompare(a.desde))) {
    const recibos = await recibosDe(duena, id);
    if (recibos.some(({ lineas }) => lineas.some(({ codigo }) => codigo === 'ASUETO'))) return desde;
  }
  return null;
}

export async function nominaDeLaFinca(duena: ClienteDeDemo, dia: string): Promise<Nomina> {
  const trabajadores = await duena.get<{ id: string }[]>('/api/planilla/trabajadores');
  const { condiciones } = await duena.get<{ condiciones: Condicion[] }>(
    `/api/planilla/trabajadores/${trabajadores[0]!.id}`,
  );
  const vigente = condicionVigente(condiciones, dia);
  const planillas = await duena.get<Semana[]>('/api/planilla/planillas');
  const sinAprobar = planillas.find(({ estado }) => estado === 'calculada');
  return {
    jornaleros: trabajadores.length,
    jornal: vigente ? aCentavos(vigente.salarioBase) : null,
    semana: sinAprobar ? { ...sinAprobar, neto: aCentavos(sinAprobar.totalNeto) } : null,
    semanaConAsueto: await semanaConAsuetoDe(duena, planillas),
  };
}

export interface Dinero {
  porCobrar: number;
  guardado: number;
  /** La venta de papaya que se hace en vivo: las cajas de un corte al precio del producto. */
  ventaEnVivo: { cajas: number; monto: number };
  banco: number;
  porPagar: number;
}

export async function dineroDeLaFinca(duena: ClienteDeDemo, plan: PlanDeLaFinca): Promise<Dinero> {
  const productos = await duena.get<{ codigo: string; precio: string }[]>('/api/cuentas-por-cobrar/productos');
  const precio = aCentavos(productos.find(({ codigo }) => codigo === 'PAP')!.precio);
  const contado = await leer.contadoDelPeriodo(duena, plan.inicio, plan.dia);
  const { antiguedad } = await leer.porCobrar(duena, plan.dia);
  return {
    porCobrar: sumar(antiguedad),
    guardado: aCentavos(contado.porDepositar),
    ventaEnVivo: { cajas: CAJAS_DE_UN_CORTE, monto: precio * CAJAS_DE_UN_CORTE },
    banco: sumar(await leer.saldoEnLibros(duena, plan.dia)),
    porPagar: aCentavos(await leer.porPagar(duena, plan.dia)),
  };
}
