import { and, eq, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SaldosDeClientes } from '../../aplicacion/puertos/puertos-de-documentos.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';

/**
 * Lo que el cliente le debe a la empresa activa: los cargos vigentes (en un saldo inicial, lo que faltaba cobrar al
 * corte) menos los abonos vigentes y menos lo que se cobró y se aplicó a sus cargos. Es la cifra del aviso del límite de
 * crédito; los saldos derivados completos (por fecha de corte, con castigos y ajustes) llegan con CXC-2.
 */
export class SaldosDeClientesDrizzle implements SaldosDeClientes {
  async saldoCentavos(clienteId: string): Promise<number> {
    const tx = transaccionEnCurso();
    const [documentosVigentes] = await tx
      .select({
        neto: sql<string>`coalesce(sum(case ${documentos.clase}
          when 'cargo' then coalesce(${documentos.saldoAlInicio}, ${documentos.total})
          else -${documentos.total} end), 0)`,
      })
      .from(documentos)
      .where(and(eq(documentos.clienteId, clienteId), eq(documentos.estado, 'vigente')));
    const [cobrado] = await tx
      .select({ total: sql<string>`coalesce(sum(${aplicacionesDeCobros.monto}), 0)` })
      .from(aplicacionesDeCobros)
      .where(and(eq(aplicacionesDeCobros.clienteId, clienteId), eq(aplicacionesDeCobros.vigente, true)));
    return aCentavos(documentosVigentes?.neto ?? '0') - aCentavos(cobrado?.total ?? '0');
  }
}
