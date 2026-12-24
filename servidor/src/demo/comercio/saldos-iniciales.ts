/** Con qué llega el comercio a su fecha de inicio: banco, existencias, lo que le deben y lo que debe. */
import { APERTURA, ARTICULOS } from './datos.js';
import type { PlanDelComercio } from './plan.js';
import { q, type Tienda } from './tienda.js';

async function banco({ actores, cuentaBancariaId }: Tienda, fecha: string): Promise<void> {
  await actores.dueno.post('/api/bancos/saldos-iniciales', {
    cuentaBancariaId,
    tipo: 'credito',
    fecha,
    monto: q(APERTURA.banco),
  });
}

async function existencias({ actores, articulos, bodegaId }: Tienda): Promise<void> {
  await actores.dueno.post('/api/inventarios/metodo-de-costeo', { metodo: 'promedio_ponderado' });
  for (const { codigo, costo, unidadesAlMes } of ARTICULOS) {
    await actores.dueno.post('/api/inventarios/saldos-iniciales', {
      articuloId: articulos.get(codigo),
      bodegaId,
      cantidad: String(unidadesAlMes),
      costoTotal: q(costo * unidadesAlMes),
    });
  }
}

async function porCobrar({ actores, terceros }: Tienda, fecha: string): Promise<void> {
  for (const [i, monto] of APERTURA.porCobrar.entries()) {
    await actores.dueno.post('/api/cuentas-por-cobrar/saldos-iniciales', {
      clienteId: terceros.alCredito[i],
      tipo: 'factura',
      serie: 'EJEMPLO',
      numero: `A-${i + 1}`,
      fechaEmision: fecha,
      vencimiento: fecha,
      total: q(monto),
      saldoPendiente: q(monto),
    });
  }
}

async function porPagar({ actores, terceros }: Tienda, fecha: string): Promise<void> {
  await actores.dueno.post('/api/cuentas-por-pagar/saldos-iniciales', {
    proveedorId: terceros.proveedores.mercaderia.id,
    tipo: 'factura',
    serie: 'EJEMPLO',
    numero: 'A-100',
    fechaEmision: fecha,
    vencimiento: fecha,
    total: q(APERTURA.porPagar),
    saldoPendiente: q(APERTURA.porPagar),
  });
}

export async function cargarSaldosIniciales(tienda: Tienda, plan: PlanDelComercio): Promise<void> {
  const { actores, empresaId } = tienda;
  await actores.dueno.put(`/api/empresas/${empresaId}/carga-inicial`, { fechaDeInicio: plan.fechaDeInicio });
  await banco(tienda, plan.fechaDeApertura);
  await existencias(tienda);
  await porCobrar(tienda, plan.fechaDeApertura);
  await porPagar(tienda, plan.fechaDeApertura);
}
