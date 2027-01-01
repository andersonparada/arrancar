/** Cobra por transferencia, un recibo por cliente, lo que se le debía de antes de una fecha. */
import { randomUUID } from 'node:crypto';
import { aCentavos } from '../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from './cliente.js';
import { q } from './comunes.js';

interface Cargo {
  id: string;
  saldo: string;
  fechaEmision: string;
}

export interface QuienCobra {
  cliente: ClienteDeDemo;
  cuentaBancariaId: string;
  clienteIds: readonly string[];
}

export async function cobrarLoFiado(
  { cliente, cuentaBancariaId, clienteIds }: QuienCobra,
  { fecha, antesDe }: { fecha: string; antesDe: string },
): Promise<void> {
  for (const clienteId of clienteIds) {
    const ruta = `/api/cuentas-por-cobrar/documentos?clienteId=${clienteId}&limite=200`;
    const { elementos } = await cliente.get<{ elementos: Cargo[] }>(ruta);
    const pendientes = elementos.filter((cargo) => cargo.fechaEmision < antesDe && aCentavos(cargo.saldo) > 0);
    if (pendientes.length === 0) continue;
    await cliente.post('/api/cuentas-por-cobrar/cobros', {
      ...{ clienteId, forma: 'deposito', medio: 'transferencia', fecha, cuentaBancariaId },
      ...{ referencia: `Transferencia del ${fecha}`, claveDeIdempotencia: randomUUID() },
      monto: q(pendientes.reduce((total, { saldo }) => total + aCentavos(saldo), 0)),
      aplicaciones: pendientes.map(({ id, saldo }) => ({ cargoId: id, monto: saldo })),
    });
  }
}
