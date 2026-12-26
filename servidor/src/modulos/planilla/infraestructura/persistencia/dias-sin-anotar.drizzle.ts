import { and, asc, between, eq, exists, gte, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type * as puertos from '../../aplicacion/puertos/puertos-de-dias-sin-anotar.js';
import type * as tipos from '../../dominio/dias-de-cuadrilla/dias-sin-anotar.tipos.js';
import { condiciones } from './condiciones.tablas.js';
import { conSuRelacion } from './condiciones-de-la-fecha.sql.js';
import { cuadrillas } from './cuadrillas.tablas.js';
import { asistenciasDelDia, diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { horariosCortos } from './horarios-cortos.tablas.js';
import { formasDeLabor, labores } from './labores.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { asuetosDeLaEmpresa } from './semana-del-dia.drizzle.js';
import { tarjetasDelDia } from './tarjetas-del-dia.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

const propiaYAbierta = and(eq(cuadrillas.clase, 'propia'), eq(cuadrillas.estado, 'abierta'));

/** Las propias del grupo que existían en el período; de las cerradas, solo las que tienen días anotados. */
function cuadrillasDel({ grupoDePagoId, desde, hasta, atras }: puertos.LecturaDeLoAnotado) {
  const [c, d] = [cuadrillas, diasDeCuadrilla];
  const conDias = transaccionEnCurso()
    .select({ uno: sql`1` })
    .from(d)
    .where(and(eq(d.cuadrillaId, c.id), eq(d.estado, 'vigente'), between(d.fecha, atras, hasta)));
  const { vigenteDesde, vigenteHasta, localidadId } = c;
  return transaccionEnCurso()
    .select({ id: c.id, nombre: c.nombre, localidadId, vigenteDesde, vigenteHasta })
    .from(c)
    .where(
      and(
        eq(c.clase, 'propia'),
        eq(c.grupoDePagoId, grupoDePagoId),
        lte(vigenteDesde, hasta),
        or(isNull(vigenteHasta), gte(vigenteHasta, desde)),
        or(eq(c.estado, 'abierta'), exists(conDias)),
      ),
    )
    .orderBy(asc(c.nombre));
}

const COLUMNAS_DEL_TRAMO = {
  trabajadorId: relacionesLaborales.trabajadorId,
  nombre: terceros.nombreMostrar,
  localidadId: condiciones.localidadId,
  fechaDeInicio: relacionesLaborales.fechaDeInicio,
  fechaDeFin: relacionesLaborales.fechaDeFin,
  vigenteDesde: condiciones.vigenteDesde,
  vigenteHasta: condiciones.vigenteHasta,
  tipoDePago: condiciones.tipoDePago,
  tipoDeContrato: relacionesLaborales.tipoDeContrato,
  fechaAncla: gruposDePago.fechaAncla,
  esMadre: trabajadores.esMadre,
};

/** Las condiciones del grupo que tocan el período, con su relación. */
const delGrupoEnElPeriodo = ({ grupoDePagoId, desde, hasta }: puertos.LecturaDeLoAnotado) =>
  and(
    eq(condiciones.grupoDePagoId, grupoDePagoId),
    lte(condiciones.vigenteDesde, hasta),
    or(isNull(condiciones.vigenteHasta), gte(condiciones.vigenteHasta, desde)),
    lte(relacionesLaborales.fechaDeInicio, hasta),
    or(isNull(relacionesLaborales.fechaDeFin), gte(relacionesLaborales.fechaDeFin, desde)),
  );

function tramosDel(lectura: puertos.LecturaDeLoAnotado): Promise<tipos.TramoDeCondicion[]> {
  return transaccionEnCurso()
    .select(COLUMNAS_DEL_TRAMO)
    .from(condiciones)
    .innerJoin(relacionesLaborales, conSuRelacion)
    .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
    .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
    .innerJoin(gruposDePago, eq(gruposDePago.id, condiciones.grupoDePagoId))
    .where(delGrupoEnElPeriodo(lectura))
    .orderBy(asc(relacionesLaborales.trabajadorId), asc(condiciones.vigenteDesde));
}

async function asistenciasDe(ids: string[], desde: string, hasta: string): Promise<tipos.AsistenciaAnotada[]> {
  const [a, d] = [asistenciasDelDia, diasDeCuadrilla];
  if (ids.length === 0) return [];
  const filas = await transaccionEnCurso()
    .select({
      trabajadorId: a.trabajadorId,
      cuadrillaId: d.cuadrillaId,
      fecha: d.fecha,
      situacion: a.situacion,
      parte: a.parte,
      causa: a.causaDelDiaIncompleto,
    })
    .from(a)
    .innerJoin(d, eq(d.id, a.diaId))
    .where(
      and(inArray(a.trabajadorId, ids), eq(a.vigente, true), eq(d.estado, 'vigente'), between(d.fecha, desde, hasta)),
    );
  return filas.map(({ causa, parte, ...fila }) => ({ ...fila, parte: Number(parte), conCausa: causa !== null }));
}

async function diasDe(cuadrillaIds: string[], desde: string, hasta: string): Promise<tipos.DiaAnotadoDeCuadrilla[]> {
  const d = diasDeCuadrilla;
  if (cuadrillaIds.length === 0) return [];
  return transaccionEnCurso()
    .select({ cuadrillaId: d.cuadrillaId, fecha: d.fecha, conGente: sql<boolean>`not ${d.nadieTrabajo}` })
    .from(d)
    .where(and(inArray(d.cuadrillaId, cuadrillaIds), eq(d.estado, 'vigente'), between(d.fecha, desde, hasta)));
}

/**
 * Lo escrito en Novedades (menos lo nacido de un día, que ya está en las asistencias; un monto o las horas extra o
 * nocturnas solas no dicen que el día se trabajó, ni el cálculo lo paga) y las jornadas de cuadrilla repartidas.
 */
async function aManoDe(ids: string[], desde: string, hasta: string): Promise<tipos.CoberturaAMano[]> {
  if (ids.length === 0) return [];
  const personas = sql`${sql.param(ids)}::uuid[]`;
  const { rows } = await transaccionEnCurso().execute<{ trabajador_id: string; fecha: string; dias: string }>(sql`
    select n.trabajador_id, n.fecha::text as fecha,
           (case when n.clase in ('dias', 'ausencia') then coalesce(n.cantidad, 1) else 1 end)::text as dias
      from planilla.novedades n
     where n.trabajador_id = any (${personas}) and n.estado = 'vigente' and n.origen <> 'dia_de_cuadrilla'
       and n.clase not in ('monto', 'horas') and n.fecha between ${desde}::date and ${hasta}::date
    union all
    select a.trabajador_id, j.fecha::text, a.jornales::text
      from planilla.asistentes_de_jornada a
      join planilla.jornadas_de_cuadrilla j on j.id = a.jornada_id and j.estado = 'vigente'
     where a.trabajador_id = any (${personas}) and a.vigente and j.fecha between ${desde}::date and ${hasta}::date`);
  return rows.map((f) => ({ trabajadorId: f.trabajador_id, fecha: f.fecha, dias: Number(f.dias) }));
}

/** Todos los de la empresa: el de cada cuadrilla y el que rige cuando no tiene uno propio. */
function horariosDeLaEmpresa() {
  const { id, cuadrillaId, diaDeLaSemana, modo, horas, vigenteDesde, estado } = horariosCortos;
  return transaccionEnCurso()
    .select({ id, cuadrillaId, diaDeLaSemana, modo, horas, vigenteDesde, estado })
    .from(horariosCortos);
}

export class DiasSinAnotarDrizzle implements puertos.ConsultasDeDiasSinAnotar {
  async anotado(lectura: puertos.LecturaDeLoAnotado) {
    const { hasta, atras } = lectura;
    const suyas = await cuadrillasDel(lectura);
    if (suyas.length === 0) return { cuadrillas: [], tramos: [], asistencias: [], dias: [], aMano: [], horarios: [] };
    const tramos = await tramosDel(lectura);
    const ids = [...new Set(tramos.map(({ trabajadorId }) => trabajadorId))];
    const cuadrillaIds = suyas.map(({ id }) => id);
    return {
      cuadrillas: suyas,
      tramos,
      asistencias: await asistenciasDe(ids, atras, hasta),
      dias: await diasDe(cuadrillaIds, atras, hasta),
      aMano: await aManoDe(ids, atras, hasta),
      horarios: await horariosDeLaEmpresa(),
    };
  }

  asuetosDeLaEmpresa(localidadIds: string[]) {
    return asuetosDeLaEmpresa(localidadIds);
  }

  async grupoDeLaCuadrilla(cuadrillaId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ grupoDePagoId: cuadrillas.grupoDePagoId })
      .from(cuadrillas)
      .where(and(propiaYAbierta, eq(cuadrillas.id, cuadrillaId)));
    return fila?.grupoDePagoId ?? null;
  }

  laboresSinDestino({ grupoDePagoId, desde, hasta }: Omit<puertos.LecturaDeLoAnotado, 'atras'>) {
    const [t, d] = [tarjetasDelDia, diasDeCuadrilla];
    return transaccionEnCurso()
      .selectDistinct({ id: labores.id, nombre: labores.nombre })
      .from(t)
      .innerJoin(d, eq(d.id, t.diaId))
      .innerJoin(formasDeLabor, eq(formasDeLabor.id, t.formaDeLaborId))
      .innerJoin(labores, eq(labores.id, formasDeLabor.laborId))
      .where(
        and(
          eq(d.grupoDePagoId, grupoDePagoId),
          eq(d.estado, 'vigente'),
          between(d.fecha, desde, hasta),
          eq(t.vigente, true),
          isNull(t.moduloDeRubro),
          isNull(labores.destinoDelCosto),
        ),
      )
      .orderBy(asc(labores.nombre));
  }
}
