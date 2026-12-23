/** Lo que Bancos dice de un movimiento (QA-R2): sus ligas y si se ofrece anularlo, sea una nota o un cheque. */
import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';

export async function loQueDiceBancos(cliente: ClienteApi, movimientoId: string) {
  const [cheque] = await comoPropietario<{ id: string }>('select id from bancos.cheques where movimiento_id = $1', [
    movimientoId,
  ]);
  const { cuerpo } = await cliente.get(cheque ? '/api/bancos/cheques' : `/api/bancos/notas/${movimientoId}`);
  const suyo = cheque ? (cuerpo as Array<{ id: string }>).find(({ id }) => id === cheque.id) : cuerpo;
  const { ligas, puedeAnular } = suyo as { ligas: unknown[]; puedeAnular: boolean };
  return { ligas, puedeAnular };
}

/** Sin `caso`, el movimiento se anula desde el módulo; con él, la pantalla dice por qué no o qué hacer antes. */
export async function esperarLigaDeOrigen(
  cliente: ClienteApi,
  movimientoId: string,
  { modulo, caso }: { modulo: string; caso?: string },
): Promise<void> {
  expect(await loQueDiceBancos(cliente, movimientoId)).toEqual({
    puedeAnular: false,
    ligas: [{ modulo, clase: 'origen', situacion: 'vigente', ...(caso && { caso }), documentos: [] }],
  });
}
