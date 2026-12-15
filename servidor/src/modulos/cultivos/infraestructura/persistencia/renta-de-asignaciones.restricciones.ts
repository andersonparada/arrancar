import { sql } from 'drizzle-orm';
import { check, foreignKey, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { contratos } from '../../../parcelas/infraestructura/persistencia/contratos.tablas.js';

type ColumnasDeRenta = Record<
  | 'origen'
  | 'estado'
  | 'empresaId'
  | 'localidadId'
  | 'cicloId'
  | 'contratoId'
  | 'mes'
  | 'cantidad'
  | 'articuloId'
  | 'valorUnitario',
  AnyPgColumn
>;

/**
 * Llaves y reglas de la renta en especie de `cultivos.asignaciones` (`diseno-cultivos.md` §5.11): el contrato es de
 * Parcelas (`usaTablasDe`, `no action`: un contrato con renta devengada no se borra) y la llave compuesta con la
 * localidad obliga a que el destino sea de la misma localidad del contrato; el artículo es de Inventarios.
 */
export const restriccionesDeRentaEnEspecie = (t: ColumnasDeRenta) => [
  foreignKey({
    name: 'asignaciones_contrato_fk',
    columns: [t.contratoId, t.empresaId, t.localidadId],
    foreignColumns: [contratos.id, contratos.empresaId, contratos.localidadId],
  }),
  foreignKey({
    name: 'asignaciones_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  check(
    'asignaciones_datos_de_renta',
    sql`(${t.origen} = 'renta_en_especie' and ${t.contratoId} is not null and ${t.mes} is not null and ${t.cantidad} > 0
        and ${t.articuloId} is not null and ${t.valorUnitario} > 0 and extract(day from ${t.mes}) = 1)
      or (${t.origen} <> 'renta_en_especie' and ${t.contratoId} is null and ${t.mes} is null and ${t.cantidad} is null
        and ${t.articuloId} is null and ${t.valorUnitario} is null)`,
  ),
  uniqueIndex('asignaciones_renta_unica')
    .on(t.contratoId, t.mes, sql`coalesce(${t.cicloId}, ${t.localidadId})`)
    .where(sql`${t.estado} = 'vigente' and ${t.origen} = 'renta_en_especie'`),
];
