import { and, asc, eq, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DocumentoConSaldo, SaldosAlCorte } from '../../aplicacion/puertos/puertos-de-aplicaciones.js';
import type { SaldosDeClientes } from '../../aplicacion/puertos/puertos-de-documentos.js';
import { columnasDeDocumento } from './columnas-de-documento.js';
import { mapeadorDeDocumentoPorCobrar } from './documento-por-cobrar.mapeador.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { documentoCuentaAlCorte, saldoSql } from './saldos.sql.js';

/**
 * Los saldos derivados de los documentos de un cliente a hoy o a una fecha de corte (§3.6 de cartera): cargos con lo
 * que falta cobrar, abonos con lo que les queda libre. Un documento cuenta desde su emisión y hasta el día en que se
 * anuló o se sustituyó. La seguridad por empresa (RLS) limita las filas.
 */
export class SaldosAlCorteDrizzle implements SaldosAlCorte, SaldosDeClientes {
  async documentosDelCliente(clienteId: string, corte: string | null): Promise<DocumentoConSaldo[]> {
    const filas = await transaccionEnCurso()
      .select({ documento: columnasDeDocumento, saldoTexto: sql<string>`(${saldoSql(corte)})::text` })
      .from(documentos)
      .where(and(eq(documentos.clienteId, clienteId), documentoCuentaAlCorte(corte)))
      .orderBy(asc(documentos.fechaEmision), asc(documentos.creadoEn));
    return filas.map(({ documento, saldoTexto }) => ({
      documento: mapeadorDeDocumentoPorCobrar.aDominio(documento),
      saldoCentavos: aCentavos(saldoTexto),
    }));
  }

  /**
   * Lo que el cliente debe hoy: sus cargos menos el saldo libre de sus abonos, más lo entregado con certificador que
   * todavía no tiene factura ni cargo (§8.2), que también ocupa su límite.
   */
  async saldoCentavos(clienteId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({
        neto: sql<string>`coalesce(sum(case ${documentos.clase} when 'cargo' then ${saldoSql()} else -(${saldoSql()}) end), 0)::text`,
      })
      .from(documentos)
      .where(and(eq(documentos.clienteId, clienteId), documentoCuentaAlCorte(null)));
    return aCentavos(fila?.neto ?? '0') + (await this.porFacturarCentavos(clienteId));
  }

  /** La función ve las ventas de todas las cajas de la empresa: el límite no depende de la caja de quien vende. */
  private async porFacturarCentavos(clienteId: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ total: string }>(sql`
      select coalesce(sum(monto_centavos), 0)::text as total
      from cuentas_por_cobrar.por_facturar_al('9999-12-31') where cliente_id = ${clienteId}`);
    return Number(rows[0]?.total ?? 0);
  }
}
