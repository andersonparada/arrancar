import { and, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DeudaPorClase } from '../../aplicacion/puertos/puertos-de-cobros.js';
import type { ClaseDeRecibo } from '../../dominio/cobros/clases-de-recibo.js';
import { TIPOS_DE_CONTROL } from '../../dominio/clase-del-cargo.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { documentoCuentaAlCorte, saldoSql } from './saldos.sql.js';

/** La suma de lo que falta cobrar de los cargos vigentes de una clase. Solo tablas de cartera (RLS por empresa). */
export class DeudaPorClaseDrizzle implements DeudaPorClase {
  async de(clienteId: string, clase: ClaseDeRecibo): Promise<number> {
    const deControl = clase === 'pago_de_control';
    const [fila] = await transaccionEnCurso()
      .select({ total: sql<string>`coalesce(sum(${saldoSql()}), 0)::text` })
      .from(documentos)
      .where(
        and(
          eq(documentos.clienteId, clienteId),
          eq(documentos.clase, 'cargo'),
          (deControl ? inArray : notInArray)(documentos.tipo, [...TIPOS_DE_CONTROL]),
          documentoCuentaAlCorte(null),
        ),
      );
    return aCentavos(fila?.total ?? '0');
  }
}
