import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { PersonaSugeridaDto } from '../../aplicacion/dto/jornada-de-cuadrilla.dto.js';
import type { ConsultaDeSugeridas } from '../../aplicacion/puertos/puertos-de-reparto.js';
import { asistentesDeJornada } from './asistentes-de-jornada.tablas.js';
import { conceptosDeCondicion } from './conceptos-de-condicion.tablas.js';
import { condiciones } from './condiciones.tablas.js';
import { conSuRelacion, vigenteEnLaFecha } from './condiciones-de-la-fecha.sql.js';
import { jornadasDeCuadrilla } from './jornadas-de-cuadrilla.tablas.js';
import { registradoDeVarios } from './registrado-en-la-fecha.drizzle.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

const TOPE = 300;
const JORNADAS_RECIENTES = 5;

/** Quiénes estuvieron en las últimas jornadas repartidas de la cuadrilla. */
async function recientes(cuadrillaId: string): Promise<string[]> {
  const ultimas = transaccionEnCurso()
    .select({ id: jornadasDeCuadrilla.id })
    .from(jornadasDeCuadrilla)
    .where(
      and(
        eq(jornadasDeCuadrilla.cuadrillaId, cuadrillaId),
        eq(jornadasDeCuadrilla.estado, 'vigente'),
        sql`${jornadasDeCuadrilla.repartidaEn} is not null`,
      ),
    )
    .orderBy(desc(jornadasDeCuadrilla.fecha))
    .limit(JORNADAS_RECIENTES);
  const filas = await transaccionEnCurso()
    .selectDistinct({ id: asistentesDeJornada.trabajadorId })
    .from(asistentesDeJornada)
    .where(and(inArray(asistentesDeJornada.jornadaId, ultimas), eq(asistentesDeJornada.vigente, true)));
  return filas.map(({ id }) => id);
}

/** Buscando por nombre o código se ve a todos; sin buscar, los de la última vez y los del grupo. */
function filtroDe({ buscar, grupoDePagoId }: ConsultaDeSugeridas, anteriores: string[]): SQL | undefined {
  if (buscar !== null) {
    const patron = `%${buscar.replace(/[%_\\]/g, '\\$&')}%`;
    return or(ilike(terceros.nombreMostrar, patron), ilike(trabajadores.codigo, patron));
  }
  return or(
    eq(condiciones.grupoDePagoId, grupoDePagoId),
    anteriores.length === 0 ? undefined : inArray(trabajadores.id, anteriores),
  );
}

function candidatas(consulta: ConsultaDeSugeridas, anteriores: string[]) {
  const primeroLasDeAntes =
    anteriores.length === 0 ? sql`1` : sql`case when ${inArray(trabajadores.id, anteriores)} then 0 else 1 end`;
  return transaccionEnCurso()
    .select({
      trabajadorId: trabajadores.id,
      nombre: terceros.nombreMostrar,
      codigo: trabajadores.codigo,
      tipoDePago: condiciones.tipoDePago,
      condicionId: condiciones.id,
    })
    .from(condiciones)
    .innerJoin(relacionesLaborales, conSuRelacion)
    .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
    .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
    .where(and(vigenteEnLaFecha(consulta.fecha), filtroDe(consulta, anteriores)))
    .orderBy(primeroLasDeAntes, asc(terceros.nombreMostrar))
    .limit(TOPE);
}

async function quienesCobran(conceptoId: string | null, condicionIds: string[]): Promise<Set<string>> {
  if (conceptoId === null || condicionIds.length === 0) return new Set();
  const filas = await transaccionEnCurso()
    .select({ condicionId: conceptosDeCondicion.condicionId })
    .from(conceptosDeCondicion)
    .where(
      and(eq(conceptosDeCondicion.conceptoId, conceptoId), inArray(conceptosDeCondicion.condicionId, condicionIds)),
    );
  return new Set(filas.map(({ condicionId }) => condicionId));
}

export async function personasSugeridas(consulta: ConsultaDeSugeridas): Promise<PersonaSugeridaDto[]> {
  const anteriores = await recientes(consulta.cuadrillaId);
  const filas = await candidatas(consulta, anteriores);
  const ids = filas.map(({ trabajadorId }) => trabajadorId);
  const registrado = await registradoDeVarios(ids, consulta.fecha, consulta.jornadaId);
  const cobran = await quienesCobran(
    consulta.conceptoDeUnidadesId,
    filas.map(({ condicionId }) => condicionId),
  );
  return filas.map(({ condicionId, ...persona }) => ({
    ...persona,
    cobraLasUnidades: cobran.has(condicionId),
    estuvoEnLaUltima: anteriores.includes(persona.trabajadorId),
    registrado: deCentavos(registrado.get(persona.trabajadorId)?.dias ?? 0),
    conAusencia: registrado.get(persona.trabajadorId)?.conAusencia ?? false,
  }));
}
