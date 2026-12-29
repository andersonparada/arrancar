import { and, asc, eq, gte, lte, or, isNull, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FiltroDeNovedades, NovedadDto } from '../../aplicacion/dto/novedad.dto.js';
import type {
  CondicionDeLaFecha,
  ConsultasDeNovedades,
  PrecioPorUnidad,
  RegistradoEnLaFecha,
} from '../../aplicacion/puertos/puertos-de-novedades.js';
import type { ConceptoDeNovedad } from '../../dominio/reglas-de-novedad.js';
import { conceptos } from './conceptos.tablas.js';
import { condiciones } from './condiciones.tablas.js';
import { mapeadorDeNovedad } from './novedad.mapeador.js';
import { novedades } from './novedades.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

/** El último día de una ausencia de varios días. */
const ULTIMO_DIA = sql`${novedades.fecha} + greatest(ceil(${novedades.cantidad})::integer, 1) - 1`;

const condicionesDe = (filtro: FiltroDeNovedades) => [
  eq(novedades.estado, 'vigente'),
  filtro.trabajadorId === undefined ? undefined : eq(novedades.trabajadorId, filtro.trabajadorId),
  filtro.grupoDePagoId === undefined ? undefined : eq(novedades.grupoDePagoId, filtro.grupoDePagoId),
  filtro.desde === undefined ? undefined : gte(novedades.fecha, filtro.desde),
  filtro.hasta === undefined ? undefined : lte(novedades.fecha, filtro.hasta),
  filtro.motivo === undefined ? undefined : eq(novedades.motivoDeAusencia, filtro.motivo),
  filtro.terminaDesde === undefined ? undefined : sql`${ULTIMO_DIA} >= ${filtro.terminaDesde}::date`,
  filtro.registradasHasta === undefined ? undefined : lte(novedades.creadoEn, new Date(filtro.registradasHasta)),
];

export class ConsultasDeNovedadesDrizzle implements ConsultasDeNovedades {
  async listar(filtro: FiltroDeNovedades): Promise<NovedadDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(novedades)
      .where(and(...condicionesDe(filtro)))
      .orderBy(asc(novedades.fecha), asc(novedades.creadoEn));
    return filas.map(mapeadorDeNovedad.aDto);
  }

  async obtener(novedadId: string): Promise<NovedadDto> {
    const [fila] = await transaccionEnCurso().select().from(novedades).where(eq(novedades.id, novedadId));
    if (!fila) throw new RecursoNoEncontrado('La novedad');
    return mapeadorDeNovedad.aDto(fila);
  }

  async condicionDeLaFecha(trabajadorId: string, fecha: string): Promise<CondicionDeLaFecha | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        condicionId: condiciones.id,
        localidadId: condiciones.localidadId,
        grupoDePagoId: condiciones.grupoDePagoId,
        jornada: condiciones.jornada,
        horasSemanales: condiciones.horasSemanales,
        tipoDePago: condiciones.tipoDePago,
        relacionTerminada: sql<boolean>`${relacionesLaborales.fechaDeFin} is not null`,
      })
      .from(condiciones)
      .innerJoin(relacionesLaborales, eq(relacionesLaborales.id, condiciones.relacionId))
      .where(
        and(
          eq(relacionesLaborales.trabajadorId, trabajadorId),
          lte(relacionesLaborales.fechaDeInicio, fecha),
          or(isNull(relacionesLaborales.fechaDeFin), gte(relacionesLaborales.fechaDeFin, fecha)),
          lte(condiciones.vigenteDesde, fecha),
          or(isNull(condiciones.vigenteHasta), gte(condiciones.vigenteHasta, fecha)),
        ),
      )
      .limit(1);
    return fila ?? null;
  }

  async concepto(conceptoId: string): Promise<ConceptoDeNovedad | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        formaDeCalculo: conceptos.formaDeCalculo,
        tipo: conceptos.tipo,
        activo: conceptos.activo,
        naturaleza: conceptos.naturaleza,
        claveDeSistema: conceptos.claveDeSistema,
      })
      .from(conceptos)
      .where(eq(conceptos.id, conceptoId));
    return fila ?? null;
  }

  async precioPorUnidad(condicionId: string, conceptoId: string): Promise<PrecioPorUnidad | null> {
    const { rows } = await transaccionEnCurso().execute<PrecioPorUnidad & Record<string, unknown>>(sql`
      select coalesce(cc.valor, c.valor)::text as precio, c.unidad
        from planilla.conceptos c
        left join planilla.conceptos_de_condicion cc on cc.concepto_id = c.id and cc.condicion_id = ${condicionId}::uuid
       where c.id = ${conceptoId}::uuid and c.activo and c.tipo = 'ingreso' and c.forma_de_calculo = 'por_unidad'`);
    return rows[0] ?? null;
  }

  /**
   * Los días, las horas extra y las horas con recargo vigentes de la persona en la fecha, en centésimas. Los días cuentan los de todas las localidades,
   * los que un reparto pagó por tarea (S-1) y las partes de El día de la cuadrilla (horas ordinarias y tareas incluidas);
   * quien llama ya comprobó que ve a la persona.
   */
  async registradoEn(trabajadorId: string, fecha: string): Promise<RegistradoEnLaFecha> {
    const resultado = await transaccionEnCurso().execute<{ dias: string; horas: string; en_descanso: string }>(sql`
      select (r.dias * 100)::text as dias, (r.horas_extra * 100)::text as horas,
             (r.horas_en_descanso * 100)::text as en_descanso
        from planilla.registrado_en_la_fecha(array[${trabajadorId}]::uuid[], ${fecha}::date, null, null) r`);
    const fila = resultado.rows[0];
    const centesimas = (texto: string | undefined) => Math.round(Number(texto ?? 0));
    return {
      dias: centesimas(fila?.dias),
      horas: centesimas(fila?.horas),
      horasEnDescanso: centesimas(fila?.en_descanso),
    };
  }
}
