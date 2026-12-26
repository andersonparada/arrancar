import { and, asc, count, eq, ne, not, or, sql } from 'drizzle-orm';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { HechoEncadenado } from '../../../core/compartido/dominio/anulaciones-encadenadas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDeAprobacion,
  ConteoDeHallazgos,
  LocalidadSinDepartamento,
  PersonaSinIgss,
} from '../../aplicacion/puertos/puertos-de-recibos.js';
import { pagos } from './pagos.tablas.js';
import { declaracionesDeIgss } from './declaraciones-de-igss.tablas.js';
import { pagosDeRecibos } from './pagos-de-recibos.tablas.js';
import { intervinientesDePlanilla } from './intervinientes-de-planilla.tablas.js';
import { recibos } from './recibos.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';

const conAviso = (codigo: string) => sql`${recibos.avisos} @> ${JSON.stringify([{ codigo }])}::jsonb`;

/** Todos piden el mismo motivo: ganar menos del mínimo, un día sin completar (PL-DIA §4.4) o sin cifra para compararlo. */
const AVISOS_BAJO_EL_MINIMO = [
  'salario_bajo_el_minimo',
  'complemento_no_pagado',
  'jornal_no_completado',
  'sin_minimo_para_la_fecha',
];

/** Lo que la aprobación pregunta de una planilla: quiénes intervinieron, qué hay que revisar y si el usuario lo ve todo. */
export class ConsultasDeAprobacionDrizzle implements ConsultasDeAprobacion {
  async intervinientes(planillaId: string): Promise<Set<string>> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ usuarioId: intervinientesDePlanilla.usuarioId })
      .from(intervinientesDePlanilla)
      .where(eq(intervinientesDePlanilla.planillaId, planillaId));
    return new Set(filas.map(({ usuarioId }) => usuarioId));
  }

  async hallazgos(planillaId: string): Promise<ConteoDeHallazgos> {
    const transaccion = transaccionEnCurso();
    const contar = async (...codigos: string[]) => {
      const [fila] = await transaccion
        .select({ total: count() })
        .from(recibos)
        .where(and(eq(recibos.planillaId, planillaId), or(...codigos.map(conAviso))));
      return fila?.total ?? 0;
    };
    return {
      recibosBajoElMinimo: await contar(...AVISOS_BAJO_EL_MINIMO),
      recibosSinDocumentoExcedido: await contar('dias_sin_dpi_excedidos'),
      recibosConEmbargoFijadoSobreElTope: await contar('embargo_fijado_excede_limite'),
    };
  }

  /** Las de los recibos que no se pudieron comparar con el mínimo, con cuántas personas son. */
  async localidadesSinDepartamento(planillaId: string): Promise<LocalidadSinDepartamento[]> {
    return transaccionEnCurso()
      .select({ id: localidades.id, nombre: localidades.nombre, personas: count() })
      .from(recibos)
      .innerJoin(localidades, eq(localidades.id, recibos.localidadId))
      .where(and(eq(recibos.planillaId, planillaId), conAviso('localidad_sin_departamento')))
      .groupBy(localidades.id, localidades.nombre)
      .orderBy(asc(localidades.nombre));
  }

  /** El DPI es el de hoy: al anotarlo, la persona pasa de grupo sin volver a calcular. */
  async personasSinIgss(planillaId: string): Promise<PersonaSinIgss[]> {
    const calculadoCon = and(conAviso('sin_igss'), not(conAviso('empresa_no_inscrita_en_igss')));
    return transaccionEnCurso()
      .select({
        trabajadorId: recibos.trabajadorId,
        nombre: terceros.nombreMostrar,
        conDpi: sql<boolean>`coalesce(${terceros.dpi}, '') <> ''`,
        enTramite: sql<boolean>`${conAviso('inscripcion_en_tramite')}`,
      })
      .from(recibos)
      .innerJoin(trabajadores, eq(trabajadores.id, recibos.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(and(eq(recibos.planillaId, planillaId), calculadoCon))
      .orderBy(asc(terceros.nombreMostrar));
  }

  /** Compara los recibos visibles con los que la base cuenta sin limitar por alcance (`planilla.recibos_de_la_planilla`). */
  async veTodosLosRecibos(planillaId: string): Promise<boolean> {
    const transaccion = transaccionEnCurso();
    const [visibles] = await transaccion
      .select({ total: count() })
      .from(recibos)
      .where(eq(recibos.planillaId, planillaId));
    const respuesta = await transaccion.execute<{ total: number }>(
      sql`select planilla.recibos_de_la_planilla(${planillaId}::uuid) as total`,
    );
    return (visibles?.total ?? 0) === Number(respuesta.rows[0]?.total ?? 0);
  }

  async tienePagosVigentes(planillaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(pagosDeRecibos)
      .innerJoin(recibos, eq(recibos.id, pagosDeRecibos.reciboId))
      .where(and(eq(recibos.planillaId, planillaId), eq(pagosDeRecibos.vigente, true)));
    return (fila?.total ?? 0) > 0;
  }

  async pagosAnulados(planillaId: string): Promise<HechoEncadenado[]> {
    return transaccionEnCurso()
      .selectDistinct({ id: pagos.id, fecha: pagos.fecha, fechaDeAnulacion: pagos.fechaDeAnulacion })
      .from(pagos)
      .innerJoin(pagosDeRecibos, eq(pagosDeRecibos.pagoId, pagos.id))
      .innerJoin(recibos, eq(recibos.id, pagosDeRecibos.reciboId))
      .where(and(eq(recibos.planillaId, planillaId), eq(pagos.estado, 'anulado')));
  }

  /**
   * Lee la declaración vigente del mes con `for share`: presentarla pide `for update` y espera a que esta transacción
   * confirme, y entonces vuelve a sumar y ve la planilla aprobada o anulada. Así no se presenta una cifra vieja ni se
   * aprueba un mes que se presenta a la vez.
   */
  async mesDeIgssPresentado(mes: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ estado: declaracionesDeIgss.estado })
      .from(declaracionesDeIgss)
      .where(and(eq(declaracionesDeIgss.mes, mes), ne(declaracionesDeIgss.estado, 'anulada')))
      .for('share');
    return filas.some(({ estado }) => estado === 'presentada' || estado === 'pagada');
  }
}
