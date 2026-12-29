import { sql } from 'drizzle-orm';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AnimalEnRetiroDto,
  FiltroDeEnRetiro,
  RetiroDeCarneVigenteDto,
  RetiroDeHuevosVigenteDto,
} from '../../aplicacion/dto/aplicacion-sanitaria.dto.js';
import type { RetirosDeLotes } from '../../aplicacion/puertos/retiros-de-lotes.js';
import { TIPOS_DE_ENTRADA } from '../../dominio/movimiento-de-lote.js';
import type { Tratamiento } from '../../dominio/pasos-y-retiros.js';

/**
 * Lo que mantiene en retiro a un lote hasta `fecha`: sus aplicaciones vigentes y el retiro que trajeron las cabezas
 * pasadas desde otro lote.
 */
const retirosVigentes = (fecha: string) => sql`(
  select a.lote_id, a.id as aplicacion_id, a.producto_id, a.fecha, a.retiro_de_leche_hasta as leche,
         a.retiro_de_carne_hasta as carne, a.retiro_de_huevos_hasta as huevos
    from ganaderia.aplicaciones a
   where a.lote_id is not null and a.estado = 'vigente' and a.fecha <= ${fecha}::date
  union all
  select m.lote_id, null, m.retiro_producto_id, m.fecha, null, m.retiro_de_carne_hasta, null
    from ganaderia.movimientos_de_lote m
   where m.retiro_de_carne_hasta is not null and m.estado = 'vigente' and m.fecha <= ${fecha}::date
  union all
  select m.lote_id, null, m.retiro_de_huevos_producto_id, m.fecha, null, null, m.retiro_de_huevos_hasta
    from ganaderia.movimientos_de_lote m
   where m.retiro_de_huevos_hasta is not null and m.estado = 'vigente' and m.fecha <= ${fecha}::date
)`;

/** El retiro de una clase que más dura entre los que cubren `fecha`, con su producto. */
async function elMasLargo<T extends object>(
  columna: 'carne' | 'huevos',
  loteId: string,
  fecha: string,
): Promise<T | null> {
  const hasta = sql.raw(`r.${columna}`);
  const alias = sql.raw(columna === 'carne' ? '"retiroDeCarneHasta"' : '"retiroDeHuevosHasta"');
  const { rows } = await transaccionEnCurso().execute<T & Record<string, unknown>>(sql`
    select r.aplicacion_id as "aplicacionId", r.producto_id as "productoId", p.nombre as "productoNombre",
           r.fecha::text as "aplicadaEl", ${hasta}::text as ${alias}
      from ${retirosVigentes(fecha)} r
      join ganaderia.productos_sanitarios p on p.id = r.producto_id
     where r.lote_id = ${loteId} and ${hasta} >= ${fecha}::date
     order by ${hasta} desc limit 1`);
  return (rows[0] as T | undefined) ?? null;
}

export class RetirosDeLotesDrizzle implements RetirosDeLotes {
  deCarne(loteId: string, fecha: string): Promise<RetiroDeCarneVigenteDto | null> {
    return elMasLargo<RetiroDeCarneVigenteDto>('carne', loteId, fecha);
  }

  deHuevos(loteId: string, fecha: string): Promise<RetiroDeHuevosVigenteDto | null> {
    return elMasLargo<RetiroDeHuevosVigenteDto>('huevos', loteId, fecha);
  }

  async tratamientosPosteriores(loteId: string, fecha: string): Promise<Tratamiento[]> {
    const { rows } = await transaccionEnCurso().execute<Tratamiento & Record<string, unknown>>(sql`
      select a.fecha::text as fecha, sum(a.cabezas)::int as cabezas from ganaderia.aplicaciones a
       where a.lote_id = ${loteId} and a.estado = 'vigente' and a.fecha > ${fecha}::date
       group by a.fecha, a.producto_id
       order by a.fecha`);
    return rows;
  }
}

/** Solo los retiros de esa clase que aún no vencen: uno de huevos vigente no trae el lote a «carne». */
const porClase = (clase: FiltroDeEnRetiro['clase'], hoy: string) => {
  if (clase === 'leche') return sql`and r.leche >= ${hoy}::date`;
  if (clase === 'carne') return sql`and r.carne >= ${hoy}::date`;
  return sql``;
};

/** Los lotes con cabezas que siguen en retiro a `hoy`, de las fincas que el operador ve. */
export async function lotesEnRetiro(
  hoy: string,
  { clase, localidadId, especie }: FiltroDeEnRetiro,
): Promise<AnimalEnRetiroDto[]> {
  const { rows } = await transaccionEnCurso().execute<AnimalEnRetiroDto & Record<string, unknown>>(sql`
    select * from (
      select null::uuid as "animalId", null::text as arete, l.id as "loteId", l.codigo as "loteCodigo",
             l.localidad_id as "localidadId",
             (max(r.leche) filter (where r.leche >= ${hoy}::date))::text as "retiroDeLecheHasta",
             (max(r.carne) filter (where r.carne >= ${hoy}::date))::text as "retiroDeCarneHasta",
             (max(r.huevos) filter (where r.huevos >= ${hoy}::date))::text as "retiroDeHuevosHasta",
             (select coalesce(sum(case when m.tipo in (${enSql(TIPOS_DE_ENTRADA)}) then m.cabezas else -m.cabezas end), 0)::int
                from ganaderia.movimientos_de_lote m where m.lote_id = l.id and m.estado = 'vigente') as cabezas
        from ${retirosVigentes(hoy)} r
        join ganaderia.lotes l on l.id = r.lote_id
       where (r.leche >= ${hoy}::date or r.carne >= ${hoy}::date or r.huevos >= ${hoy}::date) ${porClase(clase, hoy)}
         ${localidadId ? sql`and l.localidad_id = ${localidadId}` : sql``}
         ${especie ? sql`and l.especie = ${especie}` : sql``}
       group by l.id
    ) en_retiro
    where cabezas > 0
    order by "loteCodigo"`);
  return rows;
}
