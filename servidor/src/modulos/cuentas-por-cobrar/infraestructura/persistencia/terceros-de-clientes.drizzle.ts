import { inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import type { TercerosDeClientes } from '../../aplicacion/puertos/puertos-de-saldos-para-contabilidad.js';

export class TercerosDeClientesDrizzle implements TercerosDeClientes {
  async de(clienteIds: readonly string[]): Promise<Map<string, string>> {
    if (clienteIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: clientes.id, terceroId: clientes.terceroId })
      .from(clientes)
      .where(inArray(clientes.id, [...new Set(clienteIds)]));
    return new Map(filas.map(({ id, terceroId }) => [id, terceroId]));
  }
}
