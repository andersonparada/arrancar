import { sql, type SQL } from 'drizzle-orm';
import type { EstadoDeAjuste } from '../../dominio/ajuste.js';
import {
  estadoDeLaFactura,
  type RazonSinFactura,
  type ResolucionDeFactura,
} from '../../dominio/factura-del-faltante.js';
import { CORREGIDO_POR_COMPLETO, COSTO_POR_FACTURAR } from './factura-pendiente.sql.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsumoPorDestino,
  FiltrosDePeriodo,
  FiltrosDeRotacionALeer,
  LecturasDeAjustesDelReporte,
  LecturasDeConsumos,
  LecturasDeRotacion,
  LecturasDeVencimientos,
  LineaDeAjusteDelReporte,
  LoteAlVencer,
  MovimientoDeRotacion,
} from '../../aplicacion/reportes/puertos-de-reportes.js';
import { aCentavosEnteros, aDiezmilesimas } from '../../dominio/decimales.js';
import type { TipoDeInventario } from '../../dominio/tipos-de-inventario.js';

const y = (condiciones: SQL[]): SQL => (condiciones.length ? sql`and ${sql.join(condiciones, sql` and `)}` : sql``);

const bodegaDe = (columna: SQL, bodegaId?: string): SQL[] => (bodegaId ? [sql`${columna} = ${bodegaId}`] : []);

const ejecutar = <Fila extends Record<string, unknown>>(consulta: SQL) =>
  transaccionEnCurso()
    .execute<Fila>(consulta)
    .then(({ rows }) => rows);

type FilaDeLote = {
  codigo: string;
  nombre: string;
  lote: string;
  vencimiento: string;
  bodega: string;
  cantidad: string;
};

const consultaDeLotes = (hasta: string, bodegaId?: string): SQL => sql`
  select a.codigo, a.nombre, l.codigo as lote, l.fecha_de_vencimiento::text as vencimiento, b.nombre as bodega, e.cantidad
  from inventarios.existencias e
  join inventarios.lotes l on l.id = e.lote_id
  join inventarios.articulos a on a.id = e.articulo_id
  join inventarios.bodegas b on b.id = e.bodega_id
  where e.cantidad > 0 and l.fecha_de_vencimiento is not null and l.fecha_de_vencimiento <= ${hasta}::date
    ${y(bodegaDe(sql`e.bodega_id`, bodegaId))}
  order by l.fecha_de_vencimiento, a.codigo, b.nombre`;

/** Los lotes con existencia que vencen hasta una fecha, leídos de `existencias` (con su seguridad por bodega). */
export class LecturasDeVencimientosDrizzle implements LecturasDeVencimientos {
  async lotesQueVencenHasta(hasta: string, bodegaId?: string): Promise<LoteAlVencer[]> {
    const filas = await ejecutar<FilaDeLote>(consultaDeLotes(hasta, bodegaId));
    return filas.map((fila) => ({
      articuloCodigo: fila.codigo,
      articuloNombre: fila.nombre,
      loteCodigo: fila.lote,
      vencimiento: fila.vencimiento,
      bodegaNombre: fila.bodega,
      cantidad: aDiezmilesimas(fila.cantidad),
    }));
  }
}

type FilaDeRotacion = {
  codigo: string;
  nombre: string;
  tipo_de_inventario: TipoDeInventario;
  inicial: string;
  final: string;
  salidas: string;
  costo: string;
  ultimo: string | null;
};

const DEL_CONSUMO = sql`m.tipo = 'salida' and d.clase in ('salida_por_consumo', 'salida_especial')`;

const consultaDeRotacion = ({ desde, hasta, bodegaId, conTraslados }: FiltrosDeRotacionALeer): SQL => sql`
  select a.codigo, a.nombre, a.tipo_de_inventario,
    coalesce(sum(m.cantidad) filter (where m.fecha < ${desde}::date), 0) as inicial,
    coalesce(sum(m.cantidad) filter (where m.fecha <= ${hasta}::date), 0) as final,
    coalesce(-sum(m.cantidad) filter (where ${DEL_CONSUMO} and m.fecha >= ${desde}::date), 0) as salidas,
    coalesce(-sum(m.costo_total) filter (where ${DEL_CONSUMO} and m.fecha >= ${desde}::date), 0) as costo,
    max(m.fecha)::text as ultimo
  from inventarios.movimientos m
  join inventarios.documentos d on d.id = m.documento_id
  join inventarios.articulos a on a.id = m.articulo_id
  join inventarios.bodegas b on b.id = m.bodega_id
  where m.vigente and m.fecha <= ${hasta}::date and m.tipo <> 'valor' and (${conTraslados} or m.tipo <> 'traslado')
    ${y(bodegaDe(sql`m.bodega_id`, bodegaId))}
  group by a.id, a.codigo, a.nombre, a.tipo_de_inventario
  order by a.codigo`;

const aMovimientoDeRotacion = (fila: FilaDeRotacion): MovimientoDeRotacion => ({
  articuloCodigo: fila.codigo,
  articuloNombre: fila.nombre,
  tipoDeInventario: fila.tipo_de_inventario,
  existenciaInicial: aDiezmilesimas(fila.inicial),
  existenciaFinal: aDiezmilesimas(fila.final),
  salidas: aDiezmilesimas(fila.salidas),
  costoDeLasSalidas: aCentavosEnteros(fila.costo),
  ultimoMovimiento: fila.ultimo,
});

/**
 * Lo que cada artículo hizo en el período, de los movimientos vigentes unidos a sus documentos (R-3). Las salidas son las
 * de los consumos y las salidas especiales; los traslados cuentan en las existencias de cada bodega.
 */
export class LecturasDeRotacionDrizzle implements LecturasDeRotacion {
  async movimientosDelPeriodo(filtros: FiltrosDeRotacionALeer): Promise<MovimientoDeRotacion[]> {
    return (await ejecutar<FilaDeRotacion>(consultaDeRotacion(filtros))).map(aMovimientoDeRotacion);
  }
}

type FilaDeConsumo = {
  destino: string;
  concepto: string | null;
  localidad: string | null;
  departamento: string | null;
  documentos: string;
  renglones: string;
  costo: string;
};

const consultaDeConsumos = ({ desde, hasta, bodegaId }: FiltrosDePeriodo): SQL => sql`
  select d.destino, cg.nombre as concepto, loc.nombre as localidad, dep.nombre as departamento,
    count(distinct d.id) as documentos, count(*) as renglones, -sum(m.costo_total) as costo
  from inventarios.documentos d
  join inventarios.movimientos m on m.documento_id = d.id and m.vigente and m.tipo = 'salida'
  left join libro_de_compras.conceptos_de_gasto cg on cg.id = d.concepto_de_gasto_id
  left join empresas.localidades loc on loc.id = d.localidad_id
  left join empresas.departamentos dep on dep.id = d.departamento_id
  where d.clase = 'salida_por_consumo' and d.estado = 'vigente'
    and d.fecha between ${desde}::date and ${hasta}::date ${y(bodegaDe(sql`d.bodega_id`, bodegaId))}
  group by d.destino, cg.nombre, loc.nombre, dep.nombre
  order by d.destino, cg.nombre nulls last, loc.nombre nulls last, dep.nombre nulls last`;

const aConsumo = (fila: FilaDeConsumo): ConsumoPorDestino => ({
  destino: fila.destino,
  conceptoNombre: fila.concepto,
  localidadNombre: fila.localidad,
  departamentoNombre: fila.departamento,
  documentos: Number(fila.documentos),
  renglones: Number(fila.renglones),
  costo: aCentavosEnteros(fila.costo),
});

/** Las salidas por consumo vigentes del período por destino, concepto de gasto, localidad y departamento. */
export class LecturasDeConsumosDrizzle implements LecturasDeConsumos {
  async consumosPorDestino(filtros: FiltrosDePeriodo): Promise<ConsumoPorDestino[]> {
    return (await ejecutar<FilaDeConsumo>(consultaDeConsumos(filtros))).map(aConsumo);
  }
}

type FilaDeAjuste = {
  numero: number;
  fecha: string;
  estado: EstadoDeAjuste;
  bodega: string;
  codigo: string;
  nombre: string;
  causa: string;
  cantidad: string;
  con_soporte: boolean;
  requiere_factura: boolean;
  resolucion: ResolucionDeFactura | null;
  sin_factura_por: RazonSinFactura | null;
  corregido: boolean;
  sin_costo: boolean;
  factura_numero: string;
  origen: string;
  aprobado_por_nombre: string | null;
  autoaprobada: boolean;
};

// La factura se dice por línea, con los mismos fragmentos que la lista y el cierre.
const consultaDeAjustes = ({ desde, hasta, bodegaId }: FiltrosDePeriodo): SQL => sql`
  select a.numero, a.fecha::text, a.estado, b.nombre as bodega, ar.codigo, ar.nombre, l.causa, l.cantidad,
    coalesce(l.con_soporte, l.soporte_numero is not null and l.soporte_archivo_id is not null) as con_soporte, l.requiere_factura,
    l.factura_resolucion as resolucion, l.sin_factura_por,
    coalesce(${CORREGIDO_POR_COMPLETO}, false) as corregido,
    coalesce(${COSTO_POR_FACTURAR} = 0, false) as sin_costo,
    concat_ws('-', l.serie_fel, l.numero_fel) as factura_numero,
    a.origen, nullif(btrim(concat_ws(' ', u.nombres, u.apellidos)), '') as aprobado_por_nombre,
    a.origen = 'venta_anulada' and a.aprobado_por is not distinct from a.creado_por as autoaprobada
  from inventarios.lineas_de_ajuste l
  join inventarios.ajustes a on a.id = l.ajuste_id
  join inventarios.bodegas b on b.id = a.bodega_id
  join inventarios.articulos ar on ar.id = l.articulo_id
  left join core.usuarios u on u.id = a.aprobado_por
  where a.fecha between ${desde}::date and ${hasta}::date ${y(bodegaDe(sql`a.bodega_id`, bodegaId))}
  order by l.causa, a.fecha, a.numero, l.orden`;

const aLineaDeAjuste = (fila: FilaDeAjuste): LineaDeAjusteDelReporte => ({
  numeroDeAjuste: fila.numero,
  fecha: fila.fecha,
  estado: fila.estado,
  bodegaNombre: fila.bodega,
  articuloCodigo: fila.codigo,
  articuloNombre: fila.nombre,
  causa: fila.causa,
  cantidad: aDiezmilesimas(fila.cantidad),
  tieneSoporte: fila.con_soporte,
  requiereFactura: fila.requiere_factura,
  factura: estadoDeLaFactura({
    estadoDelAjuste: fila.estado,
    requiereFactura: fila.requiere_factura,
    resolucion: fila.resolucion,
    sinFacturaPor: fila.sin_factura_por,
    corregidoPorCompleto: fila.corregido,
    sinCostoPorFacturar: fila.sin_costo,
  }),
  facturaNumero: fila.factura_numero,
  origen: fila.origen,
  aprobadoPorNombre: fila.aprobado_por_nombre,
  autoaprobada: fila.autoaprobada,
});

/** Las líneas de los ajustes del período, unidas a su ajuste (la seguridad por bodega las protege). */
export class LecturasDeAjustesDelReporteDrizzle implements LecturasDeAjustesDelReporte {
  async lineasDeAjustes(filtros: FiltrosDePeriodo): Promise<LineaDeAjusteDelReporte[]> {
    return (await ejecutar<FilaDeAjuste>(consultaDeAjustes(filtros))).map(aLineaDeAjuste);
  }
}
