import { and, between, eq, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type {
  CondicionDeSalario,
  LectorDeRelacionesPorLiquidar,
  NovedadDeFiniquito,
  PagoDeRelacion,
  RelacionPorLiquidar,
} from '../../aplicacion/puertos/puertos-de-finiquito.js';
import type { FilaDeCondicion } from './condiciones-de-relaciones.drizzle.js';
import {
  derivadosDe,
  fuentesDeLasRelaciones,
  type DerivadosDeLaLiquidacion,
  type FilaDeRelacion,
} from './fuentes-de-las-relaciones.drizzle.js';
import { cuandoSeGano } from './novedades-de-calculo.drizzle.js';
import { novedades } from './novedades.tablas.js';
import { lista } from './pendientes-para-finiquito.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

const condicionDeSalario = (fila: FilaDeCondicion): CondicionDeSalario => ({
  vigenteDesde: fila.vigenteDesde,
  tipoDePago: fila.tipoDePago,
  unidadDelSalario: fila.unidadDelSalario,
  salarioBase: fila.salarioBase === null ? null : aCentavos(fila.salarioBase),
});

/** Lo que de la condición vigente al terminar decide cómo se liquida. */
const datosDeLaCondicion = (condicion: FilaDeCondicion, todas: CondicionDeSalario[]) => ({
  condicionId: condicion.id,
  grupoDePagoId: condicion.grupoDePagoId,
  localidadId: condicion.localidadId,
  departamentoId: condicion.departamentoId,
  claseDeTrabajo: condicion.claseDeTrabajo,
  destinoDelCosto: condicion.destinoDelCosto,
  tipoDePago: condicion.tipoDePago,
  unidadDelSalario: condicion.unidadDelSalario,
  salarioBase: condicion.salarioBase === null ? null : aCentavos(condicion.salarioBase),
  actividad: condicion.actividad,
  jornada: condicion.jornada,
  horasSemanales: condicion.horasSemanales,
  condiciones: todas,
});

/** Lo de la relación misma que decide su liquidación. */
const datosDeLaRelacion = (relacion: FilaDeRelacion) => ({
  trabajadorId: relacion.trabajadorId,
  relacionId: relacion.id,
  fechaDeInicio: relacion.fechaDeInicio,
  antiguedadDesde: relacion.antiguedadDesde,
  fechaDeFin: relacion.fechaDeFin ?? '',
  causaDeFin: relacion.causaDeFin ?? 'otra',
  tipoDeContrato: relacion.tipoDeContrato,
  modalidadDelPlazo: relacion.modalidadDelPlazo,
  fechaDeFinEstimada: relacion.fechaDeFinEstimada,
});

/** La relación con lo de su última condición y de su persona, tal como la liquida el finiquito. */
export function relacionPorLiquidar(
  datos: { relacion: FilaDeRelacion; condiciones: FilaDeCondicion[]; derivados: DerivadosDeLaLiquidacion },
  trabajador: typeof trabajadores.$inferSelect,
): RelacionPorLiquidar {
  const { relacion, condiciones, derivados } = datos;
  const { salarios, ...resto } = derivados;
  const condicion = condiciones[condiciones.length - 1]!;
  return {
    ...datosDeLaCondicion(condicion, salarios.length > 0 ? salarios : condiciones.map(condicionDeSalario)),
    ...datosDeLaRelacion(relacion),
    datosIncompletos: trabajador.datosIncompletos,
    ...resto,
    afiliadoIgss: trabajador.afiliadoIgss,
    esMadre: trabajador.esMadre,
  };
}

const novedadDeFiniquito = (fila: typeof novedades.$inferSelect): NovedadDeFiniquito => ({
  id: fila.id,
  fecha: fila.fecha,
  clase: fila.clase,
  motivoDeAusencia: null,
  conceptoId: fila.conceptoId,
  cantidad: null,
  monto: fila.monto,
  periodoDePrestacion: fila.periodoDePrestacion,
  ...cuandoSeGano(fila),
  registradaPor: fila.creadoPor,
});

/** ¿La relación se liquida en esta planilla? Su última condición es del grupo, tiene causa de fin y no se liquidó ya. */
const entraAlFiniquito = (
  datos: { relacion: FilaDeRelacion; condicion: FilaDeCondicion | undefined; planilla: PlanillaParaLeer },
  liquidadas: Set<string>,
): boolean =>
  datos.condicion?.grupoDePagoId === datos.planilla.grupoDePagoId &&
  datos.relacion.causaDeFin !== null &&
  !liquidadas.has(datos.relacion.id);

/** Lee las relaciones terminadas en el rango de una planilla de finiquito, bajo la seguridad por empresa, localidad y grupo (RLS). */
export class LectorDeRelacionesPorLiquidarDrizzle implements LectorDeRelacionesPorLiquidar {
  async leer(planilla: PlanillaParaLeer): Promise<RelacionPorLiquidar[]> {
    const filas = await transaccionEnCurso()
      .select({ relacion: relacionesLaborales, trabajador: trabajadores })
      .from(relacionesLaborales)
      .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
      .where(between(relacionesLaborales.fechaDeFin, planilla.desde, planilla.hasta))
      .orderBy(relacionesLaborales.fechaDeFin, relacionesLaborales.id);
    const fuentes = await fuentesDeLasRelaciones(
      planilla,
      filas.map(({ relacion }) => relacion),
    );
    return filas.flatMap(({ relacion, trabajador }) => {
      const lista = fuentes.condiciones.get(relacion.id) ?? [];
      const condicion = lista[lista.length - 1];
      if (!entraAlFiniquito({ relacion, condicion, planilla }, fuentes.liquidadas)) return [];
      const derivados = derivadosDe(relacion, {
        ...fuentes,
        conIsr: fuentes.conIsr.has(condicion!.id),
        conPrestacionFija: lista.some(({ id }) => fuentes.conPrestacionFija.has(id)),
      });
      return [relacionPorLiquidar({ relacion, condiciones: lista, derivados }, trabajador)];
    });
  }

  async contarTodas(planilla: PlanillaParaLeer): Promise<number> {
    const respuesta = await transaccionEnCurso().execute<{ total: number }>(
      sql`select planilla.relaciones_por_liquidar(${planilla.grupoDePagoId}::uuid, ${planilla.desde}::date, ${planilla.hasta}::date, ${planilla.planillaId}::uuid) as total`,
    );
    return Number(respuesta.rows[0]?.total ?? 0);
  }

  async recibenLoPosterior(pagos: readonly PagoDeRelacion[]): Promise<(string | null)[]> {
    if (pagos.length === 0) return [];
    const relaciones = lista(
      pagos.map(({ relacionId }) => relacionId),
      'uuid',
    );
    const periodos = lista(
      pagos.map(({ periodo }) => periodo),
      'date',
    );
    const { rows } = await transaccionEnCurso().execute<{ recibe: string | null }>(sql`
      select planilla.relacion_que_recibe_lo_posterior(pago.relacion, pago.periodo) as recibe
        from unnest(${relaciones}, ${periodos}) with ordinality as pago(relacion, periodo, orden)
       order by pago.orden`);
    return rows.map(({ recibe }) => recibe);
  }

  async novedadesDeMonto(
    planilla: PlanillaParaLeer,
    trabajadorIds: string[],
  ): Promise<Map<string, NovedadDeFiniquito[]>> {
    const resultado = new Map<string, NovedadDeFiniquito[]>();
    if (trabajadorIds.length === 0) return resultado;
    const filas = await transaccionEnCurso()
      .select()
      .from(novedades)
      .where(
        and(
          eq(novedades.estado, 'vigente'),
          eq(novedades.clase, 'monto'),
          inArray(novedades.trabajadorId, trabajadorIds),
          lte(novedades.fecha, planilla.hasta),
          or(isNull(novedades.planillaId), eq(novedades.planillaId, planilla.planillaId)),
        ),
      )
      .orderBy(novedades.fecha, novedades.id);
    for (const fila of filas) {
      resultado.set(fila.trabajadorId, [...(resultado.get(fila.trabajadorId) ?? []), novedadDeFiniquito(fila)]);
    }
    return resultado;
  }
}
