import { eq } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import type { CondicionesDeClientes } from '../../aplicacion/puertos/puertos-de-condiciones.js';
import {
  SIN_CONDICIONES,
  type CambioDeCondiciones,
  type CondicionesDeCredito,
} from '../../dominio/condiciones-de-credito.js';
import { condicionesDeCredito } from './condiciones-de-credito.tablas.js';

/**
 * Las condiciones son por empresa (RLS por empresa); los clientes, por cuenta (RLS por cuenta). Una fila por cliente y
 * empresa, que nunca se borra.
 */
export class CondicionesDeClientesDrizzle implements CondicionesDeClientes {
  async de(clienteId: string): Promise<CondicionesDeCredito> {
    const [fila] = await transaccionEnCurso()
      .select({ dias: condicionesDeCredito.diasDeCredito, limite: condicionesDeCredito.limiteDeCredito })
      .from(condicionesDeCredito)
      .where(eq(condicionesDeCredito.clienteId, clienteId));
    if (!fila) return SIN_CONDICIONES;
    return { diasDeCredito: fila.dias, limiteCentavos: fila.limite === null ? null : aCentavos(fila.limite) };
  }

  async existeElCliente(clienteId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: clientes.id })
      .from(clientes)
      .where(eq(clientes.id, clienteId));
    return fila !== undefined;
  }

  async guardar(clienteId: string, cambio: CambioDeCondiciones): Promise<void> {
    const inicial = { ...SIN_CONDICIONES, ...cambio };
    const columnas = (valores: CambioDeCondiciones) => ({
      ...(valores.diasDeCredito !== undefined && { diasDeCredito: valores.diasDeCredito }),
      ...(valores.limiteCentavos !== undefined && {
        limiteDeCredito: valores.limiteCentavos === null ? null : deCentavos(valores.limiteCentavos),
      }),
    });
    await transaccionEnCurso()
      .insert(condicionesDeCredito)
      .values({ empresaId: contextoEnCurso().empresaId, clienteId, ...columnas(inicial) })
      .onConflictDoUpdate({
        target: [condicionesDeCredito.empresaId, condicionesDeCredito.clienteId],
        set: { ...columnas(cambio), actualizadoEn: new Date(), actualizadoPor: deLaTransaccion.usuario() },
      });
  }
}
