/** Lo que entra: el cobro de lo fiado, por transferencia, y el depósito del efectivo del mostrador. */
import { randomUUID } from 'node:crypto';
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { q, type Tienda } from './tienda.js';

const RUTA = '/api/cuentas-por-cobrar';

interface Cargo {
  id: string;
  saldo: string;
  fechaEmision: string;
}

/** Cobra por transferencia, un recibo por cliente, todo lo que se le debía de antes de `antesDe`. */
export async function cobrarLoFiado(
  { actores, terceros, cuentaBancariaId }: Tienda,
  { fecha, antesDe }: { fecha: string; antesDe: string },
): Promise<void> {
  for (const clienteId of [...terceros.alCredito, ...terceros.deServicio]) {
    const ruta = `${RUTA}/documentos?clienteId=${clienteId}&limite=200`;
    const { elementos } = await actores.dueno.get<{ elementos: Cargo[] }>(ruta);
    const pendientes = elementos.filter((cargo) => cargo.fechaEmision < antesDe && aCentavos(cargo.saldo) > 0);
    if (pendientes.length === 0) continue;
    await actores.dueno.post(`${RUTA}/cobros`, {
      clienteId,
      forma: 'deposito',
      medio: 'transferencia',
      fecha,
      cuentaBancariaId,
      referencia: `Transferencia del ${fecha}`,
      monto: q(pendientes.reduce((total, { saldo }) => total + aCentavos(saldo), 0)),
      aplicaciones: pendientes.map(({ id, saldo }) => ({ cargoId: id, monto: saldo })),
      claveDeIdempotencia: randomUUID(),
    });
  }
}

/**
 * Deposita todo el efectivo del mostrador que todavía está guardado. Son ventas sin cliente, que no dejan recibo: la
 * aplicación dice cuánto hay a esa fecha.
 */
export async function depositarElEfectivo({ actores, cuentaBancariaId }: Tienda, fecha: string): Promise<void> {
  const ruta = `${RUTA}/depositos-de-efectivo/tope?fecha=${fecha}`;
  const { montoSinRecibo } = await actores.dueno.get<{ montoSinRecibo: string }>(ruta);
  if (aCentavos(montoSinRecibo) <= 0) return;
  await actores.dueno.post(`${RUTA}/depositos-de-efectivo`, {
    cuentaBancariaId,
    fecha,
    montoSinRecibo,
    montoDepositado: montoSinRecibo,
    referencia: `Boleta del ${fecha}`,
  });
}
