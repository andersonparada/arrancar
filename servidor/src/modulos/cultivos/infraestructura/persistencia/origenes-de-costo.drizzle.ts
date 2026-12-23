import { eq, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conceptos } from '../../../bancos/infraestructura/persistencia/conceptos.tablas.js';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { OrigenesDeCosto, OrigenLeido } from '../../aplicacion/puertos/asignaciones.js';
import type { OrigenDeCompra } from '../../dominio/asignacion.js';
import {
  costoDeLineaSql,
  egresoAsignableSql,
  enSaldosInicialesSql,
  lineaAsignableSql,
  pagaJornalesSql,
  sinFacturaSql,
} from './sql-de-origenes.js';

const NO_ASIGNABLE_LINEA =
  'La línea no se puede asignar: ya entró a Inventarios o a Activos fijos, o es de un documento anulado o de una nota de crédito.';
const YA_EN_LOS_SALDOS_INICIALES =
  'La línea no se puede asignar: se descartó en «Por recibir» de Inventarios porque ya está en los saldos iniciales, así que su costo ya está contado. Si fue un error, devuélvala a esa bandeja y descártela como gasto.';
const NO_ASIGNABLE_MOVIMIENTO =
  'El movimiento no se puede asignar: no es un egreso sin factura vigente (transferencia, pago de otro módulo, anulado o revertido).';

const COLUMNAS_DE_LINEA = {
  documentoId: documentos.id,
  conceptoId: lineasDeDocumento.conceptoId,
  fecha: documentos.fechaEmision,
  costo: costoDeLineaSql,
  ivaNoAcreditable: lineasDeDocumento.ivaNoAcreditable,
  asignable: lineaAsignableSql,
  enSaldosIniciales: enSaldosInicialesSql,
  noAsignableAProduccion: conceptosDeGasto.noAsignableAProduccion,
  sinFactura: sinFacturaSql,
};

const COLUMNAS_DE_MOVIMIENTO = {
  conceptoId: movimientos.conceptoId,
  fecha: movimientos.fecha,
  monto: movimientos.montoEnQuetzales,
  asignable: egresoAsignableSql,
  noAsignableAProduccion: conceptos.noAsignableAProduccion,
  pagaJornales: pagaJornalesSql,
};

function motivoDeLaLinea({ asignable, enSaldosIniciales }: { asignable: boolean; enSaldosIniciales: boolean }) {
  if (enSaldosIniciales) return YA_EN_LOS_SALDOS_INICIALES;
  return asignable ? null : NO_ASIGNABLE_LINEA;
}

/** Lee la línea o el movimiento como lo deja ver la RLS de la empresa; Cultivos no escribe en esas tablas. */
export class OrigenesDeCostoDrizzle implements OrigenesDeCosto {
  async leer(origen: OrigenDeCompra, id: string): Promise<OrigenLeido | null> {
    return origen === 'linea_de_compra' ? this.linea(id) : this.movimiento(id);
  }

  /**
   * Candado consultivo por línea o movimiento y `for share` de su documento o movimiento: quien anula o elimina el
   * documento espera a que termine la asignación (y al revés), y dos asignaciones de lo mismo se turnan.
   */
  async bloquear(origen: OrigenDeCompra, id: string): Promise<void> {
    const bd = transaccionEnCurso();
    await bd.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`cultivos.asignaciones:${origen}:${id}`}, 0))`,
    );
    if (origen === 'linea_de_compra') await this.bloquearDocumentoDeLaLinea(id);
    else await bd.select({ id: movimientos.id }).from(movimientos).where(eq(movimientos.id, id)).for('share');
  }

  private async bloquearDocumentoDeLaLinea(lineaId: string): Promise<void> {
    const bd = transaccionEnCurso();
    const [linea] = await bd
      .select({ documentoId: lineasDeDocumento.documentoId })
      .from(lineasDeDocumento)
      .where(eq(lineasDeDocumento.id, lineaId));
    if (linea)
      await bd.select({ id: documentos.id }).from(documentos).where(eq(documentos.id, linea.documentoId)).for('share');
  }

  async asignadoVigente(origen: OrigenDeCompra, id: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ total: string }>(
      sql`select cultivos.asignado_vigente(${origen}, ${id}::uuid) as total`,
    );
    return aCentavos(rows[0]?.total ?? '0');
  }

  async ivaAsignadoVigente(lineaId: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ total: string }>(
      sql`select cultivos.iva_asignado_vigente(${lineaId}::uuid) as total`,
    );
    return aCentavos(rows[0]?.total ?? '0');
  }

  private async linea(id: string): Promise<OrigenLeido | null> {
    const [fila] = await transaccionEnCurso()
      .select(COLUMNAS_DE_LINEA)
      .from(lineasDeDocumento)
      .innerJoin(documentos, eq(documentos.id, lineasDeDocumento.documentoId))
      .innerJoin(conceptosDeGasto, eq(conceptosDeGasto.id, lineasDeDocumento.conceptoId))
      .where(eq(lineasDeDocumento.id, id));
    if (!fila) return null;
    return {
      origen: 'linea_de_compra',
      id,
      documentoId: fila.documentoId,
      conceptoId: fila.conceptoId,
      fecha: fila.fecha,
      costoCentavos: aCentavos(fila.costo),
      ivaNoAcreditableCentavos: aCentavos(fila.ivaNoAcreditable),
      noAsignableMotivo: motivoDeLaLinea(fila),
      conceptoNoAsignable: fila.noAsignableAProduccion,
      pagaJornales: false,
      // El documento de compra todavía no tiene localidad: la regla de §3.4 queda lista para cuando la tenga.
      localidadId: null,
      sinFactura: fila.sinFactura,
    };
  }

  private async movimiento(id: string): Promise<OrigenLeido | null> {
    const [fila] = await transaccionEnCurso()
      .select(COLUMNAS_DE_MOVIMIENTO)
      .from(movimientos)
      .innerJoin(conceptos, eq(conceptos.id, movimientos.conceptoId))
      .where(eq(movimientos.id, id));
    if (!fila) return null;
    return {
      origen: 'movimiento_bancario',
      id,
      documentoId: null,
      conceptoId: fila.conceptoId,
      fecha: fila.fecha,
      costoCentavos: aCentavos(fila.monto),
      ivaNoAcreditableCentavos: 0,
      noAsignableMotivo: fila.asignable ? null : NO_ASIGNABLE_MOVIMIENTO,
      conceptoNoAsignable: fila.noAsignableAProduccion,
      pagaJornales: fila.pagaJornales,
      localidadId: null,
      sinFactura: true,
    };
  }
}
