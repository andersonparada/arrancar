import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AutorizacionDelLibroVigente,
  LecturasDeLibroYSemestral,
  LineaEnTransito,
  SaldoInicialDelAnio,
} from '../../aplicacion/reportes/puertos-de-reportes.js';
import { aCentavosEnteros, aDiezmilesimas } from '../../dominio/decimales.js';
import type { TipoDeInventario } from '../../dominio/tipos-de-inventario.js';
import { costoAlCorteSql } from './sql-de-lineas-de-compra.js';
import { restoSql } from './sql-de-restos.js';

type FilaEnTransito = {
  serie: string | null;
  numero: string;
  fecha_emision: string;
  nombre_emisor: string;
  descripcion: string;
  costo: string;
};

/** Lo aplicado de la línea con fecha hasta el corte: entradas vigentes, lo repartido y lo ligado a entradas por facturar. */
const aplicadoAlCorte = (fin: string): SQL => sql`(
  (select coalesce(sum(m.costo_total), 0) from inventarios.movimientos m
    where m.linea_de_documento_de_compra_id = l.id and m.vigente and m.tipo = 'entrada' and m.fecha <= ${fin}::date)
  + (select coalesce(sum(r.monto), 0) from inventarios.repartos_de_costo r
    join inventarios.movimientos m on m.documento_id = r.documento_id and m.movimiento_de_origen_id = r.movimiento_de_entrada_id
    where m.linea_de_documento_de_compra_id = l.id and m.vigente and m.tipo = 'valor' and m.fecha <= ${fin}::date)
  + (select coalesce(sum(g.costo_recibido), 0) from inventarios.renglones_de_facturas_de_entradas g
    join inventarios.facturas_de_entradas f on f.id = g.factura_de_entrada_id
    where g.linea_de_documento_id = l.id and g.vigente and f.fecha <= ${fin}::date))`;

/** Lo descartado como resto que nunca llegó, a la fecha del corte (INV-5f). */
const restoAlCorte = (fin: string): SQL => restoSql(sql.raw('l.id'), fin);

/** El costo al corte: sin el IVA que la factura de un recibo ya había sacado para esa fecha. */
const costoAlFin = (fin: string): SQL =>
  costoAlCorteSql(
    {
      total: sql.raw('l.total'),
      iva: sql.raw('l.iva'),
      ivaNoAcreditable: sql.raw('l.iva_no_acreditable'),
      documentoId: sql.raw('d.id'),
      numero: sql.raw('l.numero'),
    },
    { alCorte: fin, fechaDeInicio: null },
  );

const consultaDeTransito = (fin: string): SQL => sql`
      select d.serie, d.numero, d.fecha_emision::text, d.nombre_emisor, l.descripcion,
        (${costoAlFin(fin)} - ${aplicadoAlCorte(fin)} - ${restoAlCorte(fin)}) as costo
      from libro_de_compras.lineas_de_documento l
      join libro_de_compras.documentos d on d.id = l.documento_id
      where l.es_inventario and d.estado = 'vigente' and d.tipo <> 'nota_de_credito' and d.fecha_emision <= ${fin}::date
        and ${costoAlFin(fin)} > ${aplicadoAlCorte(fin)} + ${restoAlCorte(fin)}
        and not exists (
          select 1 from inventarios.descartes_de_lineas x where x.linea_de_documento_id = l.id and x.vigente)
      order by d.fecha_emision, d.numero, l.numero`;

/**
 * Lo que el reporte semestral y el detalle del Libro de inventarios leen además de los cierres. Leen toda la empresa:
 * solo los usan casos de uso que ya comprobaron que quien pide el reporte ve todas las bodegas.
 */
export class LecturasDeLibroYSemestralDrizzle implements LecturasDeLibroYSemestral {
  /** El saldo inicial lleva la fecha del día anterior al inicio: pertenece al año del día siguiente a su fecha. */
  async saldosInicialesDelAnio(anio: number): Promise<SaldoInicialDelAnio[]> {
    const { rows } = await transaccionEnCurso().execute<{
      codigo: string;
      nombre: string;
      tipo_de_inventario: TipoDeInventario;
      cantidad: string;
      valor: string;
    }>(sql`
      select a.codigo, a.nombre, a.tipo_de_inventario, sum(m.cantidad) as cantidad, sum(m.costo_total) as valor
      from inventarios.movimientos m
      join inventarios.documentos d on d.id = m.documento_id
      join inventarios.articulos a on a.id = m.articulo_id
      where m.vigente and d.clase = 'saldo_inicial' and d.estado = 'vigente' and extract(year from m.fecha + 1) = ${anio}
      group by a.id, a.codigo, a.nombre, a.tipo_de_inventario
      having sum(m.cantidad) > 0
      order by a.codigo`);
    return rows.map((fila) => ({
      articuloCodigo: fila.codigo,
      articuloNombre: fila.nombre,
      tipoDeInventario: fila.tipo_de_inventario,
      cantidad: aDiezmilesimas(fila.cantidad),
      valor: aCentavosEnteros(fila.valor),
    }));
  }

  /**
   * Las líneas del libro marcadas como inventario, de facturas vigentes emitidas hasta el corte, con costo pendiente de aplicar (entradas y repartos
   * vigentes hasta el corte) y sin descartar; muestra el pendiente (V-4: se calcula con las fechas, sin tabla nueva).
   */
  async comprasEnTransito(fin: string): Promise<LineaEnTransito[]> {
    const { rows } = await transaccionEnCurso().execute<FilaEnTransito>(consultaDeTransito(fin));
    return rows.map((fila) => ({
      documento: fila.serie ? `${fila.serie}-${fila.numero}` : fila.numero,
      fechaDeEmision: fila.fecha_emision,
      proveedor: fila.nombre_emisor,
      descripcion: fila.descripcion,
      costo: aCentavosEnteros(fila.costo),
    }));
  }

  async autorizacionVigenteAl(fecha: string): Promise<AutorizacionDelLibroVigente | null> {
    const { rows } = await transaccionEnCurso().execute<{
      numero: string;
      fecha: string;
      desde: number;
      hasta: number;
    }>(sql`
      select numero_de_autorizacion as numero, fecha_de_autorizacion::text as fecha, folio_desde as desde, folio_hasta as hasta
      from inventarios.autorizaciones_del_libro
      where fecha_de_autorizacion <= ${fecha}::date
      order by fecha_de_autorizacion desc, folio_hasta desc
      limit 1`);
    const fila = rows[0];
    if (!fila) return null;
    return {
      numeroDeAutorizacion: fila.numero,
      fechaDeAutorizacion: fila.fecha,
      folioDesde: fila.desde,
      folioHasta: fila.hasta,
    };
  }
}
