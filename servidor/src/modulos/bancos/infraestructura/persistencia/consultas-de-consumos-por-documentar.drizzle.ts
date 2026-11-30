import { and, asc, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FiltroDeConsumosPorDocumentar } from '../../aplicacion/dto/consumo-por-documentar.dto.js';
import type {
  ConsultasDeConsumosPorDocumentar,
  ConsumoPorDocumentarCrudo,
} from '../../aplicacion/puertos/consultas-de-consumos-por-documentar.js';
import { CLAVE_DE_CONSUMO_POR_DOCUMENTAR } from '../../dominio/conceptos-reservados.js';
import { conceptos } from './conceptos.tablas.js';
import { cuentasBancarias } from './cuentas-bancarias.tablas.js';
import { movimientos } from './movimientos.tablas.js';

const condicionesDe = ({ cuentaBancariaId, desde, hasta }: FiltroDeConsumosPorDocumentar) =>
  and(
    eq(conceptos.claveDeSistema, CLAVE_DE_CONSUMO_POR_DOCUMENTAR),
    eq(movimientos.tipo, 'debito'),
    isNull(movimientos.anuladoEn),
    isNull(movimientos.revertidoEn),
    cuentaBancariaId ? eq(movimientos.cuentaBancariaId, cuentaBancariaId) : undefined,
    desde ? gte(movimientos.fecha, desde) : undefined,
    hasta ? lte(movimientos.fecha, hasta) : undefined,
  );

/** Los cargos con el concepto de sistema «Consumos de tarjeta por documentar»; la seguridad por empresa (RLS) limita lo que se ve. */
export class ConsultasDeConsumosPorDocumentarDrizzle implements ConsultasDeConsumosPorDocumentar {
  async listar(filtro: FiltroDeConsumosPorDocumentar): Promise<ConsumoPorDocumentarCrudo[]> {
    return transaccionEnCurso()
      .select({
        movimientoId: movimientos.id,
        cuentaBancariaId: movimientos.cuentaBancariaId,
        cuentaBancariaNombre: cuentasBancarias.nombre,
        fecha: movimientos.fecha,
        monto: movimientos.monto,
        beneficiario: movimientos.beneficiario,
        referencia: movimientos.referencia,
        observaciones: movimientos.observaciones,
        conciliado: sql<boolean>`${movimientos.conciliacionId} is not null`,
      })
      .from(movimientos)
      .innerJoin(conceptos, eq(conceptos.id, movimientos.conceptoId))
      .innerJoin(cuentasBancarias, eq(cuentasBancarias.id, movimientos.cuentaBancariaId))
      .where(condicionesDe(filtro))
      .orderBy(asc(movimientos.fecha), asc(movimientos.creadoEn));
  }
}
