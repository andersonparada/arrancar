import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  FiltrosDeRotacionALeer,
  LecturasDeRotacion,
  MovimientoDeRotacion,
} from '../../aplicacion/reportes/puertos-de-reportes.js';
import { aCentavosEnteros, aDiezmilesimas } from '../../dominio/decimales.js';
import type { TipoDeInventario } from '../../dominio/tipos-de-inventario.js';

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

/** Las salidas del período, netas de lo devuelto (es una entrada: su signo resta). Sin traslados ni ajustes. */
const DE_SALIDAS = sql`d.clase in ('salida_por_venta', 'devolucion_de_venta', 'salida_por_consumo', 'devolucion_de_obra',
  'salida_especial', 'salida_a_produccion')`;

const consultaDeRotacion = ({ desde, hasta, bodegaId, conTraslados }: FiltrosDeRotacionALeer): SQL => sql`
  select a.codigo, a.nombre, a.tipo_de_inventario,
    coalesce(sum(m.cantidad) filter (where m.fecha < ${desde}::date), 0) as inicial,
    coalesce(sum(m.cantidad) filter (where m.fecha <= ${hasta}::date), 0) as final,
    coalesce(-sum(m.cantidad) filter (where ${DE_SALIDAS} and m.fecha >= ${desde}::date), 0) as salidas,
    coalesce(-sum(m.costo_total) filter (where ${DE_SALIDAS} and m.fecha >= ${desde}::date), 0) as costo,
    max(m.fecha)::text as ultimo
  from inventarios.movimientos m
  join inventarios.documentos d on d.id = m.documento_id
  join inventarios.articulos a on a.id = m.articulo_id
  join inventarios.bodegas b on b.id = m.bodega_id
  where m.vigente and m.fecha <= ${hasta}::date and m.tipo <> 'valor' and (${conTraslados} or m.tipo <> 'traslado')
    ${bodegaId ? sql`and m.bodega_id = ${bodegaId}` : sql``}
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
 * Lo que cada artículo hizo en el período, de los movimientos vigentes (R-3). Los traslados solo cuentan en las bodegas.
 */
export class LecturasDeRotacionDrizzle implements LecturasDeRotacion {
  async movimientosDelPeriodo(filtros: FiltrosDeRotacionALeer): Promise<MovimientoDeRotacion[]> {
    return (await transaccionEnCurso().execute<FilaDeRotacion>(consultaDeRotacion(filtros))).rows.map(
      aMovimientoDeRotacion,
    );
  }
}
