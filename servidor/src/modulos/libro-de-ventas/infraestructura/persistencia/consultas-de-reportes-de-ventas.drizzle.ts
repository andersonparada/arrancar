import { and, asc, eq, gte, lte, ne, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeReportesDeVentas } from '../../aplicacion/puertos/puertos-de-reportes.js';
import type {
  DebitoDelMes,
  VentaDeActivoFijo,
  VentaDeCliente,
  VentaDeConcepto,
} from '../../dominio/reportes/filas-de-reportes.js';
import type { RangoDePeriodos } from '../../dominio/reportes/rango-de-periodos.js';
import type { TipoDte } from '../../dominio/tipos-de-documento.js';
import { conceptosDeIngreso as conceptos } from './conceptos-de-ingreso.tablas.js';
import { documentoCuentaEnReportes } from './documentos-en-reportes.js';
import { documentos } from './documentos.tablas.js';
import { lineasDeDocumento as lineas } from './lineas-de-documento.tablas.js';

/** La nota de crédito resta; todo lo demás suma. */
const signo = sql`case when ${documentos.tipo} = 'nota_de_credito' then -1 else 1 end`;
const esCredito = sql`${documentos.tipo} = 'nota_de_credito'`;
const baseDelDocumento = sql`(${documentos.total} - ${documentos.iva} - ${documentos.otrosImpuestos})`;

/** Suma con signo (o solo la parte que cumple `filtro`), en texto de `numeric`; cero si no hay filas. */
const suma = (expresion: SQL, filtro?: SQL) =>
  filtro
    ? sql<string>`coalesce(sum(${expresion}) filter (where ${filtro}), 0)`
    : sql<string>`coalesce(sum((${expresion}) * ${signo}), 0)`;

/**
 * Los documentos que cuentan en los reportes de ventas: vigentes, de los reportes de la SAT (o el recibo de una
 * empresa no afiliada) y sin los abonos ni la factura especial recibida, dentro del rango de períodos.
 */
export function documentosDelReporte(rango: RangoDePeriodos): SQL | undefined {
  return and(
    eq(documentos.estado, 'vigente'),
    documentoCuentaEnReportes(),
    ne(documentos.tipo, 'nota_de_abono'),
    ne(documentos.tipo, 'factura_especial_recibida'),
    gte(documentos.periodo, rango.desde),
    lte(documentos.periodo, rango.hasta),
  );
}

const delMes = {
  periodo: documentos.periodo,
  bienes: suma(sql`${documentos.gravadoBienes}`),
  servicios: suma(sql`${documentos.gravadoServicios}`),
  exento: suma(sql`${documentos.exento}`),
  exportacion: suma(sql`${documentos.exportacion}`),
  facturas: suma(sql`${documentos.iva}`, sql`${documentos.tipo} not in ('nota_de_credito', 'nota_de_debito')`),
  notasDeDebito: suma(sql`${documentos.iva}`, sql`${documentos.tipo} = 'nota_de_debito'`),
  notasDeCredito: suma(sql`-${documentos.iva}`, esCredito),
};

const elMasReciente = (columna: SQL | object) =>
  sql<string>`(array_agg(${columna} order by ${documentos.fechaEmision} desc, ${documentos.creadoEn} desc))[1]`;

const nombreDelCliente = elMasReciente(documentos.nombreReceptor);

const delCliente = {
  clienteId: sql<string | null>`(array_agg(${documentos.clienteId}))[1]`,
  nit: elMasReciente(documentos.nitReceptor),
  cliente: nombreDelCliente,
  documentos: sql<number>`count(*)::int`,
  ventas: suma(baseDelDocumento, sql`not (${esCredito})`),
  notasDeCredito: suma(sql`-${baseDelDocumento}`, esCredito),
  ivaNeto: suma(sql`${documentos.iva}`),
  totalNeto: suma(sql`${documentos.total}`),
};

const delConcepto = {
  concepto: conceptos.nombre,
  tipo: sql<'bien' | 'servicio'>`${conceptos.tipo}`,
  lineas: sql<number>`count(*)::int`,
  base: suma(sql`${lineas.base}`),
  iva: suma(sql`${lineas.iva}`),
  total: suma(sql`${lineas.total}`),
};

const delActivo = {
  documentoId: documentos.id,
  fecha: documentos.fechaEmision,
  tipoDte: sql<TipoDte | null>`${documentos.tipoDte}`,
  serie: documentos.serie,
  numero: documentos.numero,
  nit: documentos.nitReceptor,
  cliente: documentos.nombreReceptor,
  descripcion: lineas.descripcion,
  base: sql<string>`${lineas.base} * ${signo}`,
  iva: sql<string>`${lineas.iva} * ${signo}`,
  total: sql<string>`${lineas.total} * ${signo}`,
  procesado: sql<boolean>`${documentos.procesadoEnDestinoEn} is not null`,
};

const mesDeFila = (fila: Record<keyof typeof delMes, string>): DebitoDelMes => ({
  periodo: fila.periodo,
  bienes: aCentavos(fila.bienes),
  servicios: aCentavos(fila.servicios),
  exentoYNoAfecto: aCentavos(fila.exento),
  exportacion: aCentavos(fila.exportacion),
  debitoDeFacturas: aCentavos(fila.facturas),
  debitoDeNotasDeDebito: aCentavos(fila.notasDeDebito),
  debitoDeNotasDeCredito: aCentavos(fila.notasDeCredito),
  debitoFiscal: 0,
});

type FilaDeCliente = Pick<VentaDeCliente, 'clienteId' | 'nit' | 'cliente' | 'documentos'> &
  Record<'ventas' | 'notasDeCredito' | 'ivaNeto' | 'totalNeto', string>;

function ventaDeFila(f: FilaDeCliente): VentaDeCliente {
  const ventas = aCentavos(f.ventas);
  const notasDeCredito = aCentavos(f.notasDeCredito);
  return {
    ...f,
    ventas,
    notasDeCredito,
    ventasNetas: ventas + notasDeCredito,
    ivaNeto: aCentavos(f.ivaNeto),
    totalNeto: aCentavos(f.totalNeto),
  };
}

/** Lecturas de los reportes de ventas; RLS limita todo a la empresa de la transacción. */
export class ConsultasDeReportesDeVentasDrizzle implements ConsultasDeReportesDeVentas {
  async debitoPorMes(rango: RangoDePeriodos): Promise<DebitoDelMes[]> {
    const filas = await transaccionEnCurso()
      .select(delMes)
      .from(documentos)
      .where(documentosDelReporte(rango))
      .groupBy(documentos.periodo)
      .orderBy(asc(documentos.periodo));
    return filas.map(mesDeFila);
  }

  async ventasPorCliente(rango: RangoDePeriodos): Promise<VentaDeCliente[]> {
    const llave = sql`coalesce(${documentos.clienteId}::text, 'nit:' || ${documentos.nitReceptor})`;
    const filas = await transaccionEnCurso()
      .select(delCliente)
      .from(documentos)
      .where(documentosDelReporte(rango))
      .groupBy(llave)
      .orderBy(asc(sql`lower(${nombreDelCliente})`));
    return filas.map(ventaDeFila);
  }

  async ventasPorConcepto(rango: RangoDePeriodos): Promise<VentaDeConcepto[]> {
    const filas = await transaccionEnCurso()
      .select(delConcepto)
      .from(lineas)
      .innerJoin(documentos, and(eq(documentos.id, lineas.documentoId), eq(documentos.empresaId, lineas.empresaId)))
      .innerJoin(
        conceptos,
        and(eq(conceptos.id, lineas.conceptoDeIngresoId), eq(conceptos.empresaId, lineas.empresaId)),
      )
      .where(documentosDelReporte(rango))
      .groupBy(conceptos.id, conceptos.nombre, conceptos.tipo)
      .orderBy(asc(sql`lower(${conceptos.nombre})`));
    return filas.map((f) => ({ ...f, base: aCentavos(f.base), iva: aCentavos(f.iva), total: aCentavos(f.total) }));
  }

  async ventasDeActivosFijos(rango: RangoDePeriodos): Promise<VentaDeActivoFijo[]> {
    const filas = await transaccionEnCurso()
      .select(delActivo)
      .from(lineas)
      .innerJoin(documentos, and(eq(documentos.id, lineas.documentoId), eq(documentos.empresaId, lineas.empresaId)))
      .innerJoin(
        conceptos,
        and(eq(conceptos.id, lineas.conceptoDeIngresoId), eq(conceptos.empresaId, lineas.empresaId)),
      )
      .where(and(documentosDelReporte(rango), eq(conceptos.claveDeSistema, 'venta_de_activo_fijo')))
      .orderBy(asc(documentos.fechaEmision), asc(documentos.serie), asc(documentos.numero), asc(lineas.orden));
    return filas.map(({ procesado, ...f }) => ({
      ...f,
      base: aCentavos(f.base),
      iva: aCentavos(f.iva),
      total: aCentavos(f.total),
      procesadoEnDestino: procesado,
    }));
  }

  async ventasDelAnioPorMes(anio: number): Promise<Map<string, number>> {
    const anioTexto = String(anio).padStart(4, '0');
    const rango = { desde: `${anioTexto}-01-01`, hasta: `${anioTexto}-12-01` };
    const filas = await transaccionEnCurso()
      .select({ periodo: documentos.periodo, ventas: suma(baseDelDocumento) })
      .from(documentos)
      .where(documentosDelReporte(rango))
      .groupBy(documentos.periodo);
    return new Map(filas.map((fila) => [fila.periodo, aCentavos(fila.ventas)]));
  }
}
