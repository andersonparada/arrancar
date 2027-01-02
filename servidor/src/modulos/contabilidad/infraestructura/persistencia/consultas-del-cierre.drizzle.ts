import {
  and,
  between,
  count,
  eq,
  exists,
  gt,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  notExists,
  or,
  sql,
  sum,
} from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDelCierre,
  CuentaSinEnlace,
  HechosConError,
  LineasSinTerceroDeCuenta,
  ResumenDelMes,
} from '../../aplicacion/puertos/puertos-de-cierre.js';
import { resultadosDeLaApertura } from './resultados-de-la-apertura.js';
import type { ResultadosDeLaApertura } from '../../dominio/cierre/resultados-de-la-apertura.js';
import { lineasSinTerceroDelMes } from './lineas-sin-tercero.js';
import type { ClaveDePeriodo } from '../../dominio/periodo.js';
import { enlaces } from './enlaces.tablas.js';
import { hechos } from './hechos.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';
import type { AvisoDelHecho } from '../../dominio/hechos/plan-de-hecho.js';
import { contarHechosConAviso } from './consulta-de-notas-antiguas.js';
import type { CorregidoDespues } from '../../dominio/cierre/lo-corregido-despues.js';
import { corregidoDespuesDe } from './corregido-despues.js';
import type { Conciliatoria, CorteDeConciliatorias } from '../../dominio/cierre/conciliatorias.js';
import { conciliatoriasAlCorte } from './conciliatorias.js';
import { costosDeProduccionDelMes, saldoDeLaVariacionDeProduccion } from './costos-de-produccion-del-mes.js';
import type { CostosDeProduccionDelMes } from '../../dominio/cierre/costos-de-produccion.js';
import { saldosDeBodegaAntesDe } from './saldos-de-bodega.consulta.js';

/** Las partidas contabilizadas del período. */
const delPeriodo = ({ ejercicio, mes }: ClaveDePeriodo) =>
  and(eq(partidas.ejercicio, ejercicio), eq(partidas.mes, mes), eq(partidas.estado, 'contabilizada'));

/** Todo lo contabilizado hasta el fin del período: los ejercicios anteriores y los meses del ejercicio hasta él. */
const hastaElPeriodo = ({ ejercicio, mes }: ClaveDePeriodo) =>
  and(
    eq(partidas.estado, 'contabilizada'),
    or(lt(partidas.ejercicio, ejercicio), and(eq(partidas.ejercicio, ejercicio), lte(partidas.mes, mes))),
  );

async function contar(consulta: PromiseLike<Array<{ total: number }>>): Promise<number> {
  const [fila] = await consulta;
  return fila?.total ?? 0;
}

/** Lecturas de la lista de control del cierre: las tablas tienen seguridad por empresa (RLS). */
export class ConsultasDelCierreDrizzle implements ConsultasDelCierre {
  readonly saldosDeBodegaAntesDe = saldosDeBodegaAntesDe;

  costosDeProduccion(clave: ClaveDePeriodo): Promise<CostosDeProduccionDelMes> {
    return costosDeProduccionDelMes(clave);
  }

  saldoDeLaVariacionDeProduccion(clave: ClaveDePeriodo): Promise<number> {
    return saldoDeLaVariacionDeProduccion(clave);
  }

  lineasSinTercero(clave: ClaveDePeriodo): Promise<LineasSinTerceroDeCuenta[]> {
    return lineasSinTerceroDelMes(clave);
  }

  resultadosDeLaApertura(): Promise<ResultadosDeLaApertura> {
    return resultadosDeLaApertura();
  }

  corregidoDespuesDe(corte: string): Promise<CorregidoDespues[]> {
    return corregidoDespuesDe(corte);
  }

  conciliatoriasAlCorte(corte: CorteDeConciliatorias): Promise<Conciliatoria[]> {
    return conciliatoriasAlCorte(corte);
  }

  async resumenDelMes(clave: ClaveDePeriodo): Promise<ResumenDelMes> {
    const tx = transaccionEnCurso();
    const total = await contar(tx.select({ total: count() }).from(partidas).where(delPeriodo(clave)));
    const [sumas] = await tx
      .select({ debe: sum(lineasDePartida.debe), haber: sum(lineasDePartida.haber) })
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .where(delPeriodo(clave));
    return {
      partidas: total,
      debeCentavos: aCentavos(sumas?.debe ?? '0'),
      haberCentavos: aCentavos(sumas?.haber ?? '0'),
    };
  }

  async mayorAlCierre(clave: ClaveDePeriodo, cuentaIds: readonly string[]): Promise<Map<string, number>> {
    if (cuentaIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({
        cuentaId: lineasDePartida.cuentaId,
        debe: sum(lineasDePartida.debe),
        haber: sum(lineasDePartida.haber),
      })
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .where(and(hastaElPeriodo(clave), inArray(lineasDePartida.cuentaId, [...cuentaIds])))
      .groupBy(lineasDePartida.cuentaId);
    return new Map(filas.map((f) => [f.cuentaId, aCentavos(f.debe ?? '0') - aCentavos(f.haber ?? '0')]));
  }

  hechosSinResolver({ hasta }: { hasta: string }): Promise<number> {
    return contar(
      transaccionEnCurso()
        .select({ total: count() })
        .from(hechos)
        .where(and(inArray(hechos.estado, ['pendiente', 'con_error']), lte(hechos.fechaDelHecho, hasta))),
    );
  }

  async hechosConError({ hasta }: { hasta: string }): Promise<HechosConError> {
    const [fila] = await transaccionEnCurso()
      .select({
        hastaElMes: sql<number>`count(*) filter (where ${lte(hechos.fechaDelHecho, hasta)})`.mapWith(Number),
        posteriores: sql<number>`count(*) filter (where ${gt(hechos.fechaDelHecho, hasta)})`.mapWith(Number),
      })
      .from(hechos)
      .where(eq(hechos.estado, 'con_error'));
    return fila ?? { hastaElMes: 0, posteriores: 0 };
  }

  eventosSinHecho(nombres: readonly string[]): Promise<number> {
    if (nombres.length === 0) return Promise.resolve(0);
    return contar(
      transaccionEnCurso()
        .select({ total: count() })
        .from(registroDeEventos)
        .leftJoin(
          hechos,
          and(eq(hechos.eventoId, registroDeEventos.id), eq(hechos.empresaId, registroDeEventos.empresaId)),
        )
        .where(and(inArray(registroDeEventos.nombre, [...nombres]), isNull(hechos.eventoId))),
    );
  }

  partidasSinContabilizar({ desde, hasta }: { desde: string; hasta: string }): Promise<number> {
    return contar(
      transaccionEnCurso()
        .select({ total: count() })
        .from(partidas)
        .where(and(inArray(partidas.estado, ['borrador', 'por_aprobar']), between(partidas.fecha, desde, hasta))),
    );
  }

  registrosTardios(clave: ClaveDePeriodo): Promise<number> {
    return contar(
      transaccionEnCurso()
        .select({ total: count() })
        .from(partidas)
        .where(
          and(
            delPeriodo(clave),
            eq(partidas.tipo, 'automatica'),
            lt(partidas.fechaDelHecho, `${clave.ejercicio}-01-01`),
          ),
        ),
    );
  }

  hechosConAviso(clave: ClaveDePeriodo, aviso: AvisoDelHecho): Promise<number> {
    return contarHechosConAviso(clave, aviso);
  }

  async cuentasSinEnlaceConRol(clave: ClaveDePeriodo): Promise<CuentaSinEnlace[]> {
    const tx = transaccionEnCurso();
    const enlazada = tx
      .select({ uno: sql`1` })
      .from(enlaces)
      .where(eq(enlaces.cuentaId, lineasDePartida.cuentaId));
    const filas = await tx
      .selectDistinct({ cuentaId: lineasDePartida.cuentaId, rol: lineasDePartida.rol })
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .where(and(hastaElPeriodo(clave), isNotNull(lineasDePartida.rol), notExists(enlazada)));
    return filas.map(({ cuentaId, rol }) => ({ cuentaId, rol: rol! }));
  }

  reversasEnCuentas(clave: ClaveDePeriodo, cuentaIds: readonly string[]): Promise<number> {
    const porRol = inArray(lineasDePartida.rol, ['ajustes_de_ejercicios_anteriores', 'iva_por_rectificar']);
    const laLinea = cuentaIds.length === 0 ? porRol : or(inArray(lineasDePartida.cuentaId, [...cuentaIds]), porRol);
    const conLinea = exists(
      transaccionEnCurso()
        .select({ uno: sql`1` })
        .from(lineasDePartida)
        .where(and(eq(lineasDePartida.partidaId, partidas.id), laLinea)),
    );
    return contar(
      transaccionEnCurso()
        .select({ total: count() })
        .from(partidas)
        .where(and(delPeriodo(clave), isNotNull(partidas.reversaDeId), conLinea)),
    );
  }

  manualesEnCuentasDeControl(clave: ClaveDePeriodo): Promise<number> {
    return contar(
      transaccionEnCurso()
        .select({ total: count() })
        .from(partidas)
        .where(and(delPeriodo(clave), eq(partidas.esConciliatoria, true))),
    );
  }
}
