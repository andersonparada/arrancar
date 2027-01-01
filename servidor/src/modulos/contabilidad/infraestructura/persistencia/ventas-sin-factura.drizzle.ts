import { and, eq, inArray, sql } from 'drizzle-orm';
import type { VentasSinFacturaEnContabilidad } from '../../../core/contratos/contabilidad-ventas-sin-factura.contratos.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { CODIGO_SIN_REGLA } from '../../dominio/hechos/errores-de-hechos.js';
import { ESTADOS_QUE_SE_REPROCESAN } from '../../dominio/hechos/estado-de-hecho.js';
import { cuentas } from './cuentas.tablas.js';
import { enlaces } from './enlaces.tablas.js';
import { hechos } from './hechos.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

const ROL = 'iva_pendiente_de_documentar';

/** Los orígenes de las partidas que nacen de una venta, su devolución o su factura. */
const ORIGENES_DE_VENTA: readonly string[] = [
  'cuentas-por-cobrar.ventas',
  'cuentas-por-cobrar.ventas-por-certificar',
  'cuentas-por-cobrar.devoluciones-de-venta',
  'libro-de-ventas.documentos',
];

const EVENTOS_DE_VENTA = [
  'cuentas-por-cobrar.venta_registrada',
  'cuentas-por-cobrar.venta_entregada',
  'cuentas-por-cobrar.venta_anulada',
  'cuentas-por-cobrar.venta_sin_factura_ajustada',
  'cuentas-por-cobrar.venta_certificada',
  'cuentas-por-cobrar.devolucion_de_venta_registrada',
  'cuentas-por-cobrar.devolucion_de_venta_anulada',
  'libro-de-ventas.documento_registrado',
];

/** La enlazada hoy y las que alguna vez recibieron ese IVA, la de hoy primero. */
async function cuentasDelIva(): Promise<{ id: string; etiqueta: string }[]> {
  const tx = transaccionEnCurso();
  const enlazada = await tx.select({ id: enlaces.cuentaId }).from(enlaces).where(eq(enlaces.rol, ROL));
  const usadas = await tx
    .selectDistinct({ id: lineasDePartida.cuentaId })
    .from(lineasDePartida)
    .where(eq(lineasDePartida.rol, ROL));
  const ids = [...new Set([...enlazada, ...usadas].map(({ id }) => id))];
  if (ids.length === 0) return [];
  const filas = await tx
    .select({ id: cuentas.id, etiqueta: sql<string>`${cuentas.codigo} || ' ' || ${cuentas.nombre}` })
    .from(cuentas)
    .where(inArray(cuentas.id, ids));
  return ids.flatMap((id) => filas.filter((fila) => fila.id === id));
}

async function movimientosDe(cuentaIds: string[]) {
  const filas = await transaccionEnCurso()
    .select({
      ...{ fecha: partidas.fecha, numero: partidas.numero, glosa: partidas.glosa },
      ...{ documentoId: partidas.origenDocumentoId, origen: partidas.origenModulo },
      monto: sql<string>`sum(${lineasDePartida.haber} - ${lineasDePartida.debe})`,
    })
    .from(lineasDePartida)
    .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
    .where(and(eq(partidas.estado, 'contabilizada'), inArray(lineasDePartida.cuentaId, cuentaIds)))
    .groupBy(partidas.id)
    .orderBy(partidas.fecha, partidas.numero);
  return filas.map(({ monto, origen, ...fila }) => {
    const deVenta = origen !== null && ORIGENES_DE_VENTA.includes(origen);
    return { ...fila, deVenta, documentoId: deVenta ? fila.documentoId : null, montoCentavos: aCentavos(monto) };
  });
}

/** Del libro solo cuentan las facturas de ventas ya anotadas: las demás no tocan esa cuenta. */
async function ventasConError() {
  const documentoId = sql<string>`coalesce(${registroDeEventos.datos}->>'devolucionId',
    ${registroDeEventos.datos}->>'documentoId', ${registroDeEventos.datos}->>'ventaId')`;
  return transaccionEnCurso()
    .select({ documentoId, sinRegla: sql<boolean>`${hechos.errorCodigo} is not distinct from ${CODIGO_SIN_REGLA}` })
    .from(hechos)
    .innerJoin(registroDeEventos, eq(registroDeEventos.id, hechos.eventoId))
    .where(
      and(
        inArray(hechos.estado, [...ESTADOS_QUE_SE_REPROCESAN]),
        inArray(hechos.nombre, EVENTOS_DE_VENTA),
        sql`(${hechos.nombre} <> 'libro-de-ventas.documento_registrado'
          or jsonb_typeof(${registroDeEventos.datos}->'regulariza') = 'object')`,
      ),
    );
}

/** Lo que dice la contabilidad de las ventas sin factura, con la transacción (y la RLS) en curso. */
export class VentasSinFacturaContablesDrizzle {
  async leer(): Promise<VentasSinFacturaEnContabilidad> {
    const deLaCuenta = await cuentasDelIva();
    const ids = deLaCuenta.map(({ id }) => id);
    return {
      cuenta: deLaCuenta[0]?.etiqueta ?? null,
      movimientos: ids.length === 0 ? [] : await movimientosDe(ids),
      conError: await ventasConError(),
    };
  }
}
