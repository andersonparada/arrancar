import { and, asc, eq, gte, lte, not, sql, type SQL } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conceptos } from '../../../bancos/infraestructura/persistencia/conceptos.tablas.js';
import { cuentasBancarias } from '../../../bancos/infraestructura/persistencia/cuentas-bancarias.tablas.js';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type {
  FiltrosPorAsignar,
  LineaLeidaPorAsignar,
  MovimientoPorAsignarDto,
} from '../../aplicacion/dto/asignacion.dto.js';
import type { ConsultasPorAsignar } from '../../aplicacion/puertos/asignaciones.js';
import {
  asignadoDeLineaSql,
  asignadoDeMovimientoSql,
  costoDeLineaSql,
  egresoAsignableSql,
  lineaAsignableSql,
  pagaJornalesSql,
  sinFacturaSql,
} from './sql-de-origenes.js';

const sinNulos = (condiciones: (SQL | undefined)[]): SQL[] =>
  condiciones.filter((condicion): condicion is SQL => condicion !== undefined);

/** Líneas asignables, de conceptos que no están marcados, con algo por asignar, más los filtros. */
function condicionesDeLineas(filtros: FiltrosPorAsignar): SQL[] {
  return [
    lineaAsignableSql,
    not(conceptosDeGasto.noAsignableAProduccion),
    sql`${costoDeLineaSql} > ${asignadoDeLineaSql}`,
    ...sinNulos([
      filtros.desde ? gte(documentos.fechaEmision, filtros.desde) : undefined,
      filtros.hasta ? lte(documentos.fechaEmision, filtros.hasta) : undefined,
      filtros.proveedorId ? eq(documentos.proveedorId, filtros.proveedorId) : undefined,
      filtros.conceptoId ? eq(lineasDeDocumento.conceptoId, filtros.conceptoId) : undefined,
    ]),
  ];
}

/** Egresos asignables, sin los pagos de jornales ni los conceptos marcados, con algo por asignar, más los filtros. */
function condicionesDeMovimientos(filtros: FiltrosPorAsignar): SQL[] {
  return [
    egresoAsignableSql,
    not(conceptos.noAsignableAProduccion),
    not(pagaJornalesSql),
    sql`${movimientos.montoEnQuetzales} > ${asignadoDeMovimientoSql}`,
    ...sinNulos([
      filtros.desde ? gte(movimientos.fecha, filtros.desde) : undefined,
      filtros.hasta ? lte(movimientos.fecha, filtros.hasta) : undefined,
      filtros.conceptoId ? eq(movimientos.conceptoId, filtros.conceptoId) : undefined,
    ]),
  ];
}

const COLUMNAS_DE_LINEAS = {
  lineaId: lineasDeDocumento.id,
  documentoId: documentos.id,
  numeroDeLinea: lineasDeDocumento.numero,
  serie: documentos.serie,
  numero: documentos.numero,
  fecha: documentos.fechaEmision,
  proveedorNombre: documentos.nombreEmisor,
  conceptoId: conceptosDeGasto.id,
  conceptoNombre: conceptosDeGasto.nombre,
  descripcion: lineasDeDocumento.descripcion,
  costo: costoDeLineaSql,
  asignado: asignadoDeLineaSql,
  sinFactura: sinFacturaSql,
};

/** La bandeja «Por asignar»: lo del libro y de Bancos que todavía no se carga a la producción. */
export class ConsultasPorAsignarDrizzle implements ConsultasPorAsignar {
  async lineas(filtros: FiltrosPorAsignar): Promise<LineaLeidaPorAsignar[]> {
    const filas = await transaccionEnCurso()
      .select(COLUMNAS_DE_LINEAS)
      .from(lineasDeDocumento)
      .innerJoin(documentos, eq(documentos.id, lineasDeDocumento.documentoId))
      .innerJoin(conceptosDeGasto, eq(conceptosDeGasto.id, lineasDeDocumento.conceptoId))
      .where(and(...condicionesDeLineas(filtros)))
      .orderBy(asc(documentos.fechaEmision), asc(documentos.numero), asc(lineasDeDocumento.numero));
    return filas.map(({ serie, numero, costo, asignado, ...fila }) => ({
      ...fila,
      documento: serie ? `${serie}-${numero}` : numero,
      costo: deCentavos(aCentavos(costo)),
      asignado: deCentavos(aCentavos(asignado)),
      porAsignar: deCentavos(aCentavos(costo) - aCentavos(asignado)),
    }));
  }

  async movimientos(filtros: FiltrosPorAsignar): Promise<MovimientoPorAsignarDto[]> {
    const filas = await transaccionEnCurso()
      .select({
        movimientoId: movimientos.id,
        fecha: movimientos.fecha,
        cuentaNombre: cuentasBancarias.nombre,
        beneficiario: movimientos.beneficiario,
        referencia: movimientos.referencia,
        conceptoId: conceptos.id,
        conceptoNombre: conceptos.nombre,
        monto: movimientos.montoEnQuetzales,
        asignado: asignadoDeMovimientoSql,
      })
      .from(movimientos)
      .innerJoin(conceptos, eq(conceptos.id, movimientos.conceptoId))
      .innerJoin(cuentasBancarias, eq(cuentasBancarias.id, movimientos.cuentaBancariaId))
      .where(and(...condicionesDeMovimientos(filtros)))
      .orderBy(asc(movimientos.fecha), asc(movimientos.creadoEn));
    return filas.map(({ monto, asignado, ...fila }) => ({
      ...fila,
      monto: deCentavos(aCentavos(monto)),
      asignado: deCentavos(aCentavos(asignado)),
      porAsignar: deCentavos(aCentavos(monto) - aCentavos(asignado)),
    }));
  }
}
