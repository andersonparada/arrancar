import { sql, type SQL } from 'drizzle-orm';
import { agruparPor } from '../../../core/compartido/dominio/agrupar.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { PeriodoDeReporte } from '../../aplicacion/puertos/consultas-de-reportes.js';
import type { LoteAnotado } from '../../aplicacion/puertos/lotes-anotados.js';
import {
  CAMBIO_EN_BASE,
  CANTIDAD_BUENA_VIGENTE,
  PUESTO_AL_DIA,
  VALOR_DE_REPARTO_VIGENTE,
} from './costo-vigente.sql.js';
import { filasDe, terminadosEn } from './filas-de-reporte.js';

/** Los lotes `o` de varios productos del período que ve quien pregunta. */
const deVarios = (periodo: PeriodoDeReporte): SQL => sql`${terminadosEn(periodo)} and o.rinde = 'varios'`;

type Cabecera = Omit<LoteAnotado, 'consumos' | 'productos'>;

const cabeceras = (periodo: PeriodoDeReporte) =>
  filasDe<Cabecera>(sql`
    select o.id as "ordenId", o.numero, o.fecha::text as fecha, r.id as "recetaId", r.nombre as receta,
      o.cantidad_preparada::text as preparada, u.nombre as unidad, v.rendimiento_normal::text as normal,
      (select a.articulo_id from produccion.renglones n
         join produccion.articulos_de_renglon a on a.renglon_id = n.id and a.principal
        where n.version_id = v.id and n.es_base) as "materiaId",
      array(select p.articulo_id from produccion.productos_de_version p where p.version_id = v.id) as "enLaReceta",
      (select json_build_object('articuloId', p.articulo_id, 'unidadId', p.unidad_id, 'nombre', a.nombre,
           'unidad', pu.nombre)
         from produccion.productos_de_version p
         join inventarios.articulos a on a.id = p.articulo_id
         join inventarios.unidades pu on pu.id = p.unidad_id
        where p.version_id = v.id and p.clase = 'principal' order by p.orden limit 1) as principal,
      exists (select 1 from produccion.diferencias_de_costo d
        where d.orden_id = o.id and d.actualizacion_id is null) as pendiente
      from produccion.ordenes o
      join produccion.versiones v on v.id = o.version_id
      join produccion.recetas r on r.id = v.receta_id
      join inventarios.unidades u on u.id = v.unidad_id
     where ${deVarios(periodo)}
     order by o.fecha, o.anio, o.numero`);

type Consumo = LoteAnotado['consumos'][number] & { ordenId: string };

/** Lo usado, ya en la unidad de la bodega. */
const consumos = (periodo: PeriodoDeReporte) =>
  filasDe<Consumo>(sql`
    select c.orden_id as "ordenId", c.articulo_id as "articuloId", c.unidad_id as "unidadId",
      c.cantidad_usada::text as usada, coalesce(n.es_base, false) as "esBase"
      from produccion.consumos_de_orden c
      join produccion.ordenes o on o.id = c.orden_id
      left join produccion.renglones n on n.id = c.renglon_id
     where ${deVarios(periodo)} and c.cantidad_usada > 0`);

type Producto = Omit<LoteAnotado['productos'][number], 'costoCentavos' | 'ventaCentavos'> &
  Record<'ordenId' | 'costo' | 'venta', string>;

/** La cantidad es la de la entrada del kardex y el costo, el que hoy tiene en la ficha del lote. */
const productos = (periodo: PeriodoDeReporte) =>
  filasDe<Producto>(sql`
    select p.orden_id as "ordenId", p.articulo_id as "articuloId", a.nombre, u.nombre as unidad,
      p.unidad_id as "unidadId", p.clase, ${CANTIDAD_BUENA_VIGENTE}::text as buena, p.cantidad_danada::text as danada,
      (coalesce((select e.cantidad from inventarios.movimientos e where e.id = p.movimiento_id), 0)
        + ${CAMBIO_EN_BASE})::numeric(14,4)::text as "enBase",
      (p.costo + ${PUESTO_AL_DIA})::text as costo, coalesce(${VALOR_DE_REPARTO_VIGENTE}, 0)::text as venta
      from produccion.productos_de_orden p
      join produccion.ordenes o on o.id = p.orden_id
      join inventarios.articulos a on a.id = p.articulo_id
      join inventarios.unidades u on u.id = a.unidad_base_id
     where ${deVarios(periodo)}
     order by p.orden`);

export async function lotesAnotados(periodo: PeriodoDeReporte): Promise<LoteAnotado[]> {
  const lotes = await cabeceras(periodo);
  const usados = agruparPor(await consumos(periodo), (consumo) => consumo.ordenId);
  const salidos = agruparPor(await productos(periodo), (producto) => producto.ordenId);
  return lotes.map((lote) => ({
    ...lote,
    consumos: usados.get(lote.ordenId) ?? [],
    productos: (salidos.get(lote.ordenId) ?? []).map(({ costo, venta, ...producto }) => ({
      ...producto,
      costoCentavos: aCentavos(costo),
      ventaCentavos: aCentavos(venta),
    })),
  }));
}
