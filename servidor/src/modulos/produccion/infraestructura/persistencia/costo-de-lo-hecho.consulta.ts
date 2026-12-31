import { sql } from 'drizzle-orm';
import { agruparPor } from '../../../core/compartido/dominio/agrupar.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { PeriodoDeReporte } from '../../aplicacion/puertos/consultas-de-reportes.js';
import type { ClaseDeProducto } from '../../dominio/productos.js';
import { repartirDiferencia, type ProductoConCosto } from '../../dominio/reparto-de-diferencia.js';
import { filasDe, terminadosEn } from './filas-de-reporte.js';

/** Lo que cambió el costo de lo que ya entró de `p` (los movimientos de valor sobre su entrada). */
const PUESTO_AL_DIA = sql`coalesce((select sum(m.costo_total + m.monto_a_resultados) from inventarios.movimientos m
    where m.movimiento_de_origen_id = p.movimiento_id and m.tipo = 'valor' and m.vigente), 0)`;

/** Las diferencias del lote `o`; con `pendientes`, solo las que faltan por poner al día. */
const diferencias = (pendientes: boolean) => sql`coalesce((select sum(d.monto) from produccion.diferencias_de_costo d
    where d.orden_id = o.id ${pendientes ? sql`and d.actualizacion_id is null` : sql``}), 0)`;

const DE_UN_PRODUCTO = sql`not exists (select 1 from produccion.productos_de_orden q
    where q.orden_id = o.id and q.id <> p.id)`;

/**
 * Lo que costó cada producto de cada lote con los cambios de costo posteriores, sin lo pendiente de repartir: con un
 * solo producto, todo es suyo.
 */
export const COSTO_DE_PRODUCTO = sql`p.costo + case when ${DE_UN_PRODUCTO} then ${diferencias(false)}
    else ${PUESTO_AL_DIA} end`;

interface FilaPendiente {
  ordenId: string;
  articuloId: string;
  clase: ClaseDeProducto;
  valor: string;
  costo: string;
  pendiente: string;
}

const conCosto = (fila: FilaPendiente): ProductoConCosto => ({
  articuloId: fila.articuloId,
  clase: fila.clase,
  valorDeReparto: aCentavos(fila.valor),
  costo: aCentavos(fila.costo),
});

/** Lo que falta poner al día de los lotes de varios productos, ya repartido por artículo (en centavos). */
export async function pendienteDeLosDeVarios(periodo: PeriodoDeReporte): Promise<Map<string, number>> {
  const filas = await filasDe<FilaPendiente>(sql`
    select o.id as "ordenId", p.articulo_id as "articuloId", p.clase,
      coalesce(p.valor_de_reparto, 0)::text as valor, (p.costo + ${PUESTO_AL_DIA})::text as costo,
      ${diferencias(true)}::text as pendiente
      from produccion.ordenes o
      join produccion.productos_de_orden p on p.orden_id = o.id
     where ${terminadosEn(periodo)} and not (${DE_UN_PRODUCTO}) and ${diferencias(true)} <> 0
     order by o.id, p.orden`);
  const porArticulo = new Map<string, number>();
  for (const lote of agruparPor(filas, (fila) => fila.ordenId).values()) {
    const partes = repartirDiferencia(aCentavos(lote[0]!.pendiente), lote.map(conCosto));
    lote.forEach(({ articuloId }, i) => {
      porArticulo.set(articuloId, (porArticulo.get(articuloId) ?? 0) + partes[i]!);
    });
  }
  return porArticulo;
}
