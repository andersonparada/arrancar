/** Los libros de cada mes dicen lo mismo que el mayor, y la bandeja de la SAT espera sus tres documentos. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { sumar } from '../comparar.js';
import { SALDOS_DE_A } from './cifras.js';
import type { Control } from './comprobar-contabilidad.js';
import type { MesDeLaOficina } from './plan.js';

interface LibroDeVentas {
  resumen: { debitoFiscalDelPeriodo: string };
}

interface LibroDeCompras {
  resumen: { creditoFiscalDelPeriodo: string };
}

export const retencionesDe = async ({ cliente }: Control, mes: string): Promise<number> => {
  const ruta = `/api/libro-de-compras/retenciones?mes=${mes}`;
  const { retenciones } = await cliente.get<{ retenciones: { retenido: string }[] }>(ruta);
  return sumar(retenciones.map(({ retenido }) => retenido));
};

interface Formulario {
  remanentes: { impuestoAPagar: string } | null;
}

/** La cifra que enseña «Datos para el SAT-2237» (o el SAT-2046) como «Impuesto por pagar». */
export async function comprobarImpuestoAPagar(
  { cliente, diferencias }: Control,
  mes: string,
  esperado: number,
): Promise<void> {
  const ruta = `/api/libro-de-compras/libro/sat-2237?periodo=${mes}`;
  const { remanentes } = await cliente.get<Formulario>(ruta);
  const que = `impuesto por pagar del formulario de ${mes}`;
  if (!remanentes) return diferencias.exigir(`${que}: la pantalla dice «Por confirmar»`, false);
  diferencias.monto(que, aCentavos(remanentes.impuestoAPagar), esperado);
}

async function comprobarIva({ cliente, diferencias }: Control, mes: string): Promise<void> {
  const ventas = await cliente.get<LibroDeVentas>(`/api/libro-de-ventas/libro/${mes}`);
  const compras = await cliente.get<LibroDeCompras>(`/api/libro-de-compras/libro?periodo=${mes}`);
  const debito = aCentavos(ventas.resumen.debitoFiscalDelPeriodo);
  const credito = aCentavos(compras.resumen.creditoFiscalDelPeriodo);
  diferencias.monto(`débito fiscal del libro de ventas de ${mes}`, debito, SALDOS_DE_A.debito);
  diferencias.monto(`crédito fiscal del libro de compras de ${mes}`, credito, SALDOS_DE_A.credito);
  diferencias.monto(`IVA por pagar según los libros de ${mes}`, debito - credito, SALDOS_DE_A.ivaPorPagar);
}

export async function comprobarLibrosDeA(control: Control, { mes }: MesDeLaOficina): Promise<void> {
  const { cliente, diferencias } = control;
  await comprobarIva(control, mes);
  await comprobarImpuestoAPagar(control, mes, SALDOS_DE_A.ivaPorPagar);
  const isr = await cliente.get<{ impuestoDelPagoDirecto: string }>(`/api/libro-de-ventas/isr-mensual/${mes}`);
  diferencias.monto(`ISR mensual de ${mes}`, aCentavos(isr.impuestoDelPagoDirecto), SALDOS_DE_A.isrPorPagar);
  diferencias.monto(`retenciones de ${mes}`, await retencionesDe(control, mes), SALDOS_DE_A.retenciones);
}

export async function comprobarBandeja({ cliente, diferencias }: Control): Promise<void> {
  const { total } = await cliente.get<{ total: number }>('/api/libro-de-compras/dte-recibidos?estado=pendiente');
  diferencias.exigir(`la bandeja de la SAT tiene ${total} documentos sin registrar y se esperaban 3`, total === 3);
}
