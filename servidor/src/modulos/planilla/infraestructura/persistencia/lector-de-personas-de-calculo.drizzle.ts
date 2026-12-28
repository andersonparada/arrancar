import { and, eq, gte, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  LectorDePersonasDeCalculo,
  PersonaParaCalcular,
  PlanillaParaLeer,
} from '../../aplicacion/puertos/puertos-de-calculo.js';
import type { ConceptoAsignado, ConceptoDeCalculo, TramoDeCalculo } from '../../dominio/calculo/entrada.js';
import { conceptosDeCondicion } from './conceptos-de-condicion.tablas.js';
import { condiciones } from './condiciones.tablas.js';
import { novedadesPendientes, novedadesPorPersona, type NovedadesDeLaPersona } from './novedades-de-calculo.drizzle.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';
import { datosQueFaltan } from '../../dominio/totales-de-planilla.js';
import { tramosDelRecibo } from '../../dominio/tramos-cubiertos.js';

const SIN_LIMITE = '9999-12-31';

interface FilaDeCondicion {
  condicion: typeof condiciones.$inferSelect;
  relacion: typeof relacionesLaborales.$inferSelect;
  trabajador: typeof trabajadores.$inferSelect;
  dpi: string | null;
  nombre: string;
  departamentoCodigo: string | null;
}

/** Que la condición y la relación se crucen con el período, y la persona sea una de `ids` si se dan. */
function filtroDelPeriodo(planilla: PlanillaParaLeer, ids: string[] | null) {
  return and(
    eq(condiciones.grupoDePagoId, planilla.grupoDePagoId),
    lte(condiciones.vigenteDesde, planilla.hasta),
    or(isNull(condiciones.vigenteHasta), gte(condiciones.vigenteHasta, planilla.desde)),
    lte(relacionesLaborales.fechaDeInicio, planilla.hasta),
    or(isNull(relacionesLaborales.fechaDeFin), gte(relacionesLaborales.fechaDeFin, planilla.desde)),
    ids === null ? undefined : inArray(trabajadores.id, ids),
  );
}

/** Las condiciones del grupo que se cruzan con el período, con su relación vigente, su persona y la ubicación. */
async function condicionesDelPeriodo(planilla: PlanillaParaLeer, ids: string[] | null): Promise<FilaDeCondicion[]> {
  if (ids !== null && ids.length === 0) return [];
  return transaccionEnCurso()
    .select({
      condicion: condiciones,
      relacion: relacionesLaborales,
      trabajador: trabajadores,
      dpi: terceros.dpi,
      nombre: terceros.nombreMostrar,
      departamentoCodigo: localidades.departamentoCodigo,
    })
    .from(condiciones)
    .innerJoin(relacionesLaborales, eq(relacionesLaborales.id, condiciones.relacionId))
    .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
    .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
    .innerJoin(localidades, eq(localidades.id, condiciones.localidadId))
    .where(filtroDelPeriodo(planilla, ids))
    .orderBy(condiciones.vigenteDesde);
}

/** Lo que cada condición tiene asignado, por id de condición, con el concepto del catálogo. */
async function asignadosPorCondicion(
  condicionIds: string[],
  catalogo: ReadonlyMap<string, ConceptoDeCalculo>,
): Promise<Map<string, ConceptoAsignado[]>> {
  const resultado = new Map<string, ConceptoAsignado[]>();
  if (condicionIds.length === 0) return resultado;
  const filas = await transaccionEnCurso()
    .select()
    .from(conceptosDeCondicion)
    .where(inArray(conceptosDeCondicion.condicionId, condicionIds));
  for (const fila of filas) {
    const concepto = catalogo.get(fila.conceptoId);
    if (concepto === undefined) continue;
    const asignado = { concepto, valor: fila.valor, cantidad: fila.cantidad, consentimientoEn: fila.consentimientoEn };
    resultado.set(fila.condicionId, [...(resultado.get(fila.condicionId) ?? []), asignado]);
  }
  return resultado;
}

/** El tramo de una condición: la parte de su vigencia que cae dentro de la relación y del período, o `null`. */
function tramoDe(fila: FilaDeCondicion, datos: { planilla: PlanillaParaLeer; asignados: ConceptoAsignado[] }) {
  const { condicion: c, relacion: r } = fila;
  const desde = [c.vigenteDesde, r.fechaDeInicio, datos.planilla.desde].reduce((a, b) => (a > b ? a : b));
  const hasta = [c.vigenteHasta ?? SIN_LIMITE, r.fechaDeFin ?? SIN_LIMITE, datos.planilla.hasta].reduce((a, b) =>
    a < b ? a : b,
  );
  if (desde > hasta) return null;
  const tramo: TramoDeCalculo = {
    desde,
    hasta,
    condicion: {
      tipoDePago: c.tipoDePago,
      jornada: c.jornada,
      horasSemanales: c.horasSemanales,
      actividad: c.actividad,
      salarioBase: c.salarioBase === null ? null : aCentavos(c.salarioBase),
      unidadDelSalario: c.unidadDelSalario,
    },
    asignados: datos.asignados,
  };
  return tramo;
}

const SIN_NOVEDADES: NovedadesDeLaPersona = { delPeriodo: [], previas: [], yaTomadas: [], deMonto: [], tomadas: [] };

/** Las novedades de la persona como las pide el cálculo; sin ninguna, todas vacías. */
const novedadesDeLaPersona = (novedades: NovedadesDeLaPersona = SIN_NOVEDADES) => ({
  novedades: novedades.delPeriodo,
  novedadesPrevias: novedades.previas,
  novedadesYaTomadas: novedades.yaTomadas,
  novedadesDeMonto: novedades.deMonto,
});

/** La persona con lo que dicen su última condición, sus tramos y sus novedades. */
function personaDe(
  { condicion, relacion, trabajador, dpi, nombre, departamentoCodigo }: FilaDeCondicion,
  datos: { tramos: PersonaParaCalcular['tramos']; novedades: NovedadesDeLaPersona | undefined },
): PersonaParaCalcular {
  return {
    trabajadorId: trabajador.id,
    nombre,
    relacionId: relacion.id,
    condicionId: condicion.id,
    grupoDePagoId: condicion.grupoDePagoId,
    localidadId: condicion.localidadId,
    departamentoId: condicion.departamentoId,
    departamentoCodigo,
    claseDeTrabajo: condicion.claseDeTrabajo,
    destinoDelCosto: condicion.destinoDelCosto,
    datosIncompletos: trabajador.datosIncompletos,
    datosQueFaltan: datosQueFaltan(dpi, trabajador.fechaDeNacimiento),
    tramos: datos.tramos,
    ...novedadesDeLaPersona(datos.novedades),
    trabajador: datosDeLaPersona({ trabajador, relacion, dpi }),
  };
}

const datosDeLaPersona = ({
  trabajador,
  relacion,
  dpi,
}: Pick<FilaDeCondicion, 'trabajador' | 'relacion' | 'dpi'>): PersonaParaCalcular['trabajador'] => ({
  afiliadoIgss: trabajador.afiliadoIgss,
  numeroDeAfiliacion: trabajador.numeroDeAfiliacion,
  sinDocumento: dpi === null || dpi === '',
  inicioDeLaRelacion: relacion.fechaDeInicio,
  finDeLaRelacion: relacion.fechaDeFin,
  antiguedadDesde: relacion.antiguedadDesde,
  esMadre: trabajador.esMadre,
  tipoDeContrato: relacion.tipoDeContrato,
});

/** Lee las personas de una planilla de la base, bajo la seguridad por empresa, localidad y grupo (RLS). */
export class LectorDePersonasDeCalculoDrizzle implements LectorDePersonasDeCalculo {
  async leer(planilla: PlanillaParaLeer, catalogo: readonly ConceptoDeCalculo[]): Promise<PersonaParaCalcular[]> {
    const complementaria = planilla.tipo === 'complementaria';
    const idsPendientes = [...new Set((await novedadesPendientes(planilla)).map((n) => n.trabajadorId))];
    const filas = await condicionesDelPeriodo(planilla, complementaria ? idsPendientes : null);
    const ids = [...new Set(filas.map(({ trabajador }) => trabajador.id))];
    const novedades = await novedadesPorPersona(planilla, ids);
    const asignados = await asignadosPorCondicion(
      filas.map(({ condicion }) => condicion.id),
      new Map(catalogo.map((concepto) => [concepto.id, concepto])),
    );
    return ids.flatMap((id) => {
      const propias = filas.filter(({ trabajador }) => trabajador.id === id);
      const persona = this.persona(propias, { planilla, asignados, novedades: novedades.get(id) });
      return persona === null ? [] : [persona];
    });
  }

  async contarTodas(planilla: PlanillaParaLeer): Promise<number> {
    const complementaria = planilla.tipo === 'complementaria';
    const respuesta = await transaccionEnCurso().execute<{ total: number }>(
      sql`select planilla.personas_del_periodo(${planilla.grupoDePagoId}::uuid, ${planilla.desde}::date, ${planilla.hasta}::date, ${planilla.planillaId}::uuid, ${complementaria}) as total`,
    );
    return Number(respuesta.rows[0]?.total ?? 0);
  }

  private persona(
    filas: FilaDeCondicion[],
    datos: {
      planilla: PlanillaParaLeer;
      asignados: Map<string, ConceptoAsignado[]>;
      novedades: NovedadesDeLaPersona | undefined;
    },
  ): PersonaParaCalcular | null {
    const tramos = filas.flatMap((fila) => {
      const tramo = tramoDe(fila, {
        planilla: datos.planilla,
        asignados: datos.asignados.get(fila.condicion.id) ?? [],
      });
      return tramo === null ? [] : [{ fila, tramo }];
    });
    const ultimo = tramos[tramos.length - 1];
    if (ultimo === undefined) return null;
    const persona = personaDe(ultimo.fila, {
      tramos: tramos.map(({ tramo }) => tramo),
      novedades: datos.novedades,
    });
    const deCadaRelacion = tramos.map(({ fila, tramo }) => ({ relacionId: fila.relacion.id, ...tramo }));
    return { ...persona, tramosCubiertos: tramosDelRecibo(deCadaRelacion, { ...datos, propia: persona.relacionId }) };
  }
}
