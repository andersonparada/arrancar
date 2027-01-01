import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  FaltanteEnConteo,
  FiltrosDePeriodo,
  LecturasDeFaltantesEnConteos,
} from '../../aplicacion/reportes/puertos-de-reportes.js';
import { aCentavosEnteros, aDiezmilesimas } from '../../dominio/decimales.js';
import { consultaEntreConteos } from './entre-conteos.sql.js';

type Fila = {
  bodega: string;
  codigo: string;
  nombre: string;
  unidad: string;
  numero: number;
  fecha: string;
  anterior_numero: number | null;
  anterior_fecha: string | null;
  vendido: string;
  falto: string;
  estado: string | null;
  costo: string | null;
};

/** El costo de lo que faltó es el de las líneas de faltante del ajuste, que existe solo una vez aprobado. */
const COSTO = sql`(select sum(la.costo_total) from inventarios.lineas_de_ajuste la
  where la.ajuste_id = aj.id and la.articulo_id = e.articulo_id and la.cantidad < 0 and aj.estado = 'aprobado')`;

const consulta = ({ desde, hasta, bodegaId }: FiltrosDePeriodo): SQL => {
  const deLaBodega = bodegaId ? sql`and c.bodega_id = ${bodegaId}` : sql``;
  const conteos = sql`c.fecha between ${desde}::date and ${hasta}::date ${deLaBodega}`;
  return sql`
    select b.nombre as bodega, a.codigo, a.nombre, u.nombre as unidad, e.numero, e.fecha, e.anterior_numero,
           e.anterior_fecha, e.vendido, e.falto, aj.estado, ${COSTO} as costo
      from (${consultaEntreConteos({ conteos })}) e
      join inventarios.bodegas b on b.id = e.bodega_id
      join inventarios.articulos a on a.id = e.articulo_id
      join inventarios.unidades u on u.id = a.unidad_base_id
      left join inventarios.ajustes aj on aj.conteo_id = e.conteo_id
     order by b.nombre, a.codigo, e.fecha, e.numero`;
};

const aFaltante = (fila: Fila): FaltanteEnConteo => ({
  bodegaNombre: fila.bodega,
  articuloCodigo: fila.codigo,
  articuloNombre: fila.nombre,
  unidadNombre: fila.unidad,
  conteo: { numero: fila.numero, fecha: fila.fecha },
  anterior: fila.anterior_numero === null ? null : { numero: fila.anterior_numero, fecha: fila.anterior_fecha! },
  vendido: aDiezmilesimas(fila.vendido),
  falto: aDiezmilesimas(fila.falto),
  estadoDelAjuste: fila.estado,
  costo: fila.costo === null ? null : aCentavosEnteros(fila.costo),
});

/** Lo que faltó en cada conteo cerrado; los conteos llevan la seguridad por bodega. */
export class LecturasDeFaltantesEnConteosDrizzle implements LecturasDeFaltantesEnConteos {
  async faltantesEnConteos(filtros: FiltrosDePeriodo): Promise<FaltanteEnConteo[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(consulta(filtros));
    return rows.map(aFaltante);
  }
}
