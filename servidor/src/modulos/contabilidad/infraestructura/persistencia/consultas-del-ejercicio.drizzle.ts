import { and, asc, between, count, eq, exists, gt, inArray, not, or, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import { datosFiscalesDeEmpresa } from '../../../libro-de-compras/infraestructura/persistencia/datos-fiscales.tablas.js';
import type { ConsultasDelEjercicio, PartidaDeOtroAnio } from '../../aplicacion/puertos/puertos-de-ejercicios.js';
import type { EscalonFiscal } from '../../dominio/cierre/foto-fiscal-del-ejercicio.js';
import { MES_DE_CIERRE } from '../../dominio/periodo.js';
import { cierreDelEjercicio } from './condicion-de-cierre.js';
import { hechos } from './hechos.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

const contabilizada = eq(partidas.estado, 'contabilizada');

async function saldosDe(condicion: SQL | undefined): Promise<Map<string, number>> {
  const filas = await transaccionEnCurso()
    .select({
      cuentaId: lineasDePartida.cuentaId,
      saldo: sql<string>`coalesce(sum(${lineasDePartida.debe} - ${lineasDePartida.haber}), 0)`,
    })
    .from(lineasDePartida)
    .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
    .where(and(contabilizada, condicion))
    .groupBy(lineasDePartida.cuentaId);
  return new Map(filas.map((fila) => [fila.cuentaId, aCentavos(fila.saldo)]));
}

/**
 * Los registros y anulaciones de costos de activos de ese año que fueron a ajustes (llevan su aviso): su hecho es del
 * año en que se anotaron, así que el año lo dice la fecha del costo en el evento (CT-ORI-v).
 */
function deCostosDelAnio(ejercicio: number): SQL {
  const delAnio = `${ejercicio}-%`;
  return sql`exists (select 1 from ${hechos} inner join ${registroDeEventos} on ${registroDeEventos.id} = ${hechos.eventoId}
    where ${hechos.eventoId} = ${partidas.hechoEventoId} and ${hechos.empresaId} = ${partidas.empresaId}
      and ${hechos.avisoCodigo} = 'costo_de_activo_de_ejercicio_anterior'
      and (${registroDeEventos.datos} ->> 'fechaDelCosto' like ${delAnio}
        or exists (select 1 from jsonb_array_elements(${registroDeEventos.datos} -> 'costos') as costo
          where costo ->> 'contrapartida' is not null and costo ->> 'fechaDelCosto' like ${delAnio})))`;
}

/** Registradas en un año posterior: hechos de ese año, reversas de sus partidas o lo que además se pida. */
function delEjercicioPeroDespues(ejercicio: number, ...otras: SQL[]): SQL {
  const deSusPartidas = sql`${partidas.reversaDeId} in (select o.id from ${partidas} o where o.ejercicio = ${ejercicio})`;
  const deSusHechos = and(
    eq(partidas.tipo, 'automatica'),
    between(partidas.fechaDelHecho, `${ejercicio}-01-01`, `${ejercicio}-12-31`),
  );
  return and(contabilizada, gt(partidas.ejercicio, ejercicio), or(deSusHechos, deSusPartidas, ...otras))!;
}

/**
 * Sin las parejas que se anulan entre sí: ni la que ya tiene reversa ni la reversa de una registrada también después.
 * La reversa de una partida del propio año sí cuenta: ella sola cambia lo del año.
 */
function sinParejaDespues(ejercicio: number): SQL {
  const reversada = sql`exists (select 1 from ${partidas} r where r.reversa_de_id = ${partidas.id} and r.estado = 'contabilizada')`;
  const reversaDeOtraDeDespues = sql`exists (select 1 from ${partidas} o where o.id = ${partidas.reversaDeId} and o.ejercicio > ${ejercicio})`;
  return and(not(reversada), not(reversaDeOtraDeDespues))!;
}

async function partidasDe(condicion: SQL): Promise<PartidaDeOtroAnio[]> {
  const filas = await transaccionEnCurso()
    .select({
      id: partidas.id,
      numero: partidas.numero,
      fecha: partidas.fecha,
      glosa: partidas.glosa,
      total: partidas.total,
    })
    .from(partidas)
    .where(condicion)
    .orderBy(asc(partidas.fecha), asc(partidas.numero));
  return filas.map(({ total, ...fila }) => ({ ...fila, totalCentavos: aCentavos(total) }));
}

/** Las tablas tienen seguridad por empresa (RLS): solo se lee lo de la empresa activa. */
export class ConsultasDelEjercicioDrizzle implements ConsultasDelEjercicio {
  trasladosPosterioresA(fecha: string): Promise<Map<string, number>> {
    return saldosDe(and(eq(partidas.tipo, 'traslado'), gt(partidas.fecha, fecha)));
  }

  async cierresContabilizados(ejercicio: number): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ id: partidas.id })
      .from(partidas)
      .where(and(contabilizada, cierreDelEjercicio(ejercicio)));
    return filas.map(({ id }) => id);
  }

  saldosDeLosCierres(ejercicio: number): Promise<Map<string, number>> {
    return saldosDe(cierreDelEjercicio(ejercicio));
  }

  async partidasDelCierreSinContabilizar(ejercicio: number): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(partidas)
      .where(
        and(
          inArray(partidas.estado, ['borrador', 'por_aprobar']),
          eq(partidas.ejercicio, ejercicio),
          eq(partidas.mes, MES_DE_CIERRE),
        ),
      );
    return fila?.total ?? 0;
  }

  registradasDespues(ejercicio: number): Promise<PartidaDeOtroAnio[]> {
    return partidasDe(and(delEjercicioPeroDespues(ejercicio), sinParejaDespues(ejercicio))!);
  }

  reversasEnAjustes(ejercicio: number, cuentaDeAjustes: string | null): Promise<PartidaDeOtroAnio[]> {
    const porRol = eq(lineasDePartida.rol, 'ajustes_de_ejercicios_anteriores');
    const laLinea = cuentaDeAjustes === null ? porRol : or(porRol, eq(lineasDePartida.cuentaId, cuentaDeAjustes));
    const conLinea = exists(
      transaccionEnCurso()
        .select({ uno: sql`1` })
        .from(lineasDePartida)
        .where(and(eq(lineasDePartida.partidaId, partidas.id), laLinea)),
    );
    return partidasDe(and(delEjercicioPeroDespues(ejercicio, deCostosDelAnio(ejercicio)), conLinea)!);
  }

  /** Las tablas de Libro de compras se leen aunque esté apagado (`usaTablasDe`). */
  async escalonesFiscales(): Promise<EscalonFiscal[]> {
    const filas = await transaccionEnCurso()
      .select({
        vigenteDesde: datosFiscalesDeEmpresa.vigenteDesde,
        tipoDePersona: datosFiscalesDeEmpresa.tipoDePersona,
        regimenIva: datosFiscalesDeEmpresa.regimenIva,
        regimenIsr: datosFiscalesDeEmpresa.regimenIsr,
      })
      .from(datosFiscalesDeEmpresa)
      .where(eq(datosFiscalesDeEmpresa.empresaId, contextoEnCurso().empresaId));
    return filas as EscalonFiscal[];
  }
}
