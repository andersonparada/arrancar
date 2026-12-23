import { and, asc, desc, eq, getTableColumns, gte, isNotNull, isNull, lte, ne, sql, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  AsistenteDeJornadaDto,
  FiltroDeJornadas,
  JornadaDeCuadrillaDto,
} from '../../aplicacion/dto/jornada-de-cuadrilla.dto.js';
import type {
  ConsultasDeJornadas,
  PlanillaDeLaFecha,
  RepartoEnPlanilla,
} from '../../aplicacion/puertos/puertos-de-cuadrillas.js';
import { montoEsperado } from '../../dominio/cuadrillas/monto-esperado.js';
import { asistentesDeJornada } from './asistentes-de-jornada.tablas.js';
import { cuadrillas } from './cuadrillas.tablas.js';
import { mapeadorDeJornada } from './jornada-de-cuadrilla.mapeador.js';
import { jornadasDeCuadrilla as jornadas } from './jornadas-de-cuadrilla.tablas.js';
import { opcionesDeJornada } from './opciones-de-jornada.drizzle.js';
import { situacionDeLaJornada } from './situacion-de-jornada.js';
import { trabajadores } from './trabajadores.tablas.js';

function seleccionar(condicion: SQL | undefined) {
  return transaccionEnCurso()
    .select({
      ...getTableColumns(jornadas),
      cuadrilla: cuadrillas.nombre,
      localidadNombre: localidades.nombre,
      nombresDeQuien: usuarios.nombres,
      apellidosDeQuien: usuarios.apellidos,
    })
    .from(jornadas)
    .leftJoin(cuadrillas, eq(cuadrillas.id, jornadas.cuadrillaId))
    .leftJoin(localidades, eq(localidades.id, jornadas.localidadId))
    .leftJoin(usuarios, eq(usuarios.id, jornadas.repartidaPor))
    .where(condicion)
    .orderBy(sql`(${jornadas.repartidaEn} is not null or ${jornadas.clase} <> 'propia')`, desc(jornadas.fecha));
}

type Fila = Awaited<ReturnType<typeof seleccionar>>[number];

function aDto(fila: Fila, reparto: RepartoEnPlanilla): JornadaDeCuadrillaDto {
  const { cuadrilla, localidadNombre, nombresDeQuien, apellidosDeQuien, ...columnas } = fila;
  const datos = mapeadorDeJornada.aEntidad(columnas).instantanea();
  const { id, empresaId, origen, documentoDeOrigenId, anuladaEn, anuladaPor, ...resto } = datos;
  return {
    ...resto,
    id: id.valor,
    cuadrilla,
    localidadNombre,
    repartidaPorNombre: nombresDeQuien === null ? null : `${nombresDeQuien} ${apellidosDeQuien ?? ''}`.trim(),
    situacion: situacionDeLaJornada(datos, reparto),
    montoEsperado: montoEsperado(datos),
  };
}

function condicionesDe(filtro: FiltroDeJornadas): SQL | undefined {
  const { desde, hasta, cuadrillaId, localidadId, grupoDePagoId, clase, reparto, estado } = filtro;
  return and(
    desde === undefined ? undefined : gte(jornadas.fecha, desde),
    hasta === undefined ? undefined : lte(jornadas.fecha, hasta),
    cuadrillaId === undefined ? undefined : eq(jornadas.cuadrillaId, cuadrillaId),
    localidadId === undefined ? undefined : eq(jornadas.localidadId, localidadId),
    grupoDePagoId === undefined ? undefined : eq(jornadas.grupoDePagoId, grupoDePagoId),
    clase === undefined ? undefined : eq(jornadas.clase, clase),
    estado === undefined ? undefined : eq(jornadas.estado, estado),
    condicionDelReparto(reparto),
  );
}

function condicionDelReparto(reparto: FiltroDeJornadas['reparto']): SQL | undefined {
  if (reparto === undefined) return undefined;
  return and(
    eq(jornadas.clase, 'propia'),
    reparto === 'pendiente' ? isNull(jornadas.repartidaEn) : isNotNull(jornadas.repartidaEn),
  );
}

export class ConsultasDeJornadasDrizzle implements ConsultasDeJornadas {
  async listar(filtro: FiltroDeJornadas): Promise<JornadaDeCuadrillaDto[]> {
    const filas = await seleccionar(condicionesDe(filtro));
    const repartos = await this.repartosEnPlanilla(filas.map(({ id }) => id));
    return filas.map((fila) => aDto(fila, repartos.get(fila.id) ?? 'libre'));
  }

  async obtener(jornadaId: string): Promise<JornadaDeCuadrillaDto> {
    const [fila] = await seleccionar(eq(jornadas.id, jornadaId));
    if (!fila) throw new RecursoNoEncontrado('La jornada');
    const repartos = await this.repartosEnPlanilla([jornadaId]);
    return aDto(fila, repartos.get(jornadaId) ?? 'libre');
  }

  async asistentes(jornadaId: string): Promise<AsistenteDeJornadaDto[]> {
    const filas = await transaccionEnCurso()
      .select({
        trabajadorId: asistentesDeJornada.trabajadorId,
        nombre: terceros.nombreMostrar,
        codigo: trabajadores.codigo,
        jornales: asistentesDeJornada.jornales,
        unidades: asistentesDeJornada.unidades,
        sePagaPor: asistentesDeJornada.sePagaPor,
        altaEnElReparto: asistentesDeJornada.altaEnElReparto,
      })
      .from(asistentesDeJornada)
      .innerJoin(trabajadores, eq(trabajadores.id, asistentesDeJornada.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(and(eq(asistentesDeJornada.jornadaId, jornadaId), eq(asistentesDeJornada.vigente, true)))
      .orderBy(asc(terceros.nombreMostrar));
    return filas.map((fila) => ({ ...fila, jornales: fila.jornales === '0.50' ? '0.5' : '1' }));
  }

  opciones() {
    return opcionesDeJornada();
  }

  async hayOtraEnLaFecha(cuadrillaId: string, fecha: string, sinEsta: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: jornadas.id })
      .from(jornadas)
      .where(
        and(
          eq(jornadas.cuadrillaId, cuadrillaId),
          eq(jornadas.fecha, fecha),
          eq(jornadas.estado, 'vigente'),
          ne(jornadas.id, sinEsta),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  async planillasDeLaFecha(grupos: string[], fecha: string): Promise<PlanillaDeLaFecha[]> {
    if (grupos.length === 0) return [];
    const resultado = await transaccionEnCurso().execute<{ grupo_de_pago_id: string; estado: string }>(sql`
      select grupo_de_pago_id, estado
        from planilla.planillas_de_la_fecha(${sql.param(grupos)}::uuid[], ${fecha}::date)`);
    return resultado.rows.map((fila) => ({ grupoDePagoId: fila.grupo_de_pago_id, estado: fila.estado }));
  }

  async repartosEnPlanilla(jornadaIds: string[]): Promise<Map<string, RepartoEnPlanilla>> {
    if (jornadaIds.length === 0) return new Map();
    const resultado = await transaccionEnCurso().execute<{ jornada_id: string; estado: RepartoEnPlanilla }>(sql`
      select jornada_id, estado from planilla.repartos_en_planilla(${sql.param(jornadaIds)}::uuid[])`);
    return new Map(resultado.rows.map((fila) => [fila.jornada_id, fila.estado]));
  }
}
