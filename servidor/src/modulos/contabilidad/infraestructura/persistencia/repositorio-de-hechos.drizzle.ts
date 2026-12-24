import { and, count, desc, eq, gte, inArray, lte, notLike, or, sql, type SQL } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { CODIGO_DE_LO_RECOGIDO_POR_REVISAR } from '../../dominio/hechos/errores-de-hechos.js';
import { RESUELTO_A_MANO } from '../../dominio/hechos/estado-de-hecho.js';
import type { AvisoDelHecho } from '../../dominio/hechos/plan-de-hecho.js';
import type { FiltroDeHechos, PaginaDeHechosDto } from '../../aplicacion/dto/hecho.dto.js';
import type {
  ConsultasDeHechos,
  HechoGuardado,
  HechoPorAnotar,
  RepositorioDeHechos,
} from '../../aplicacion/puertos/puertos-de-hechos.js';
import { hechos } from './hechos.tablas.js';

const sinResolverAMano = notLike(sql`coalesce(${hechos.errorDetalle}, '')`, `${RESUELTO_A_MANO}%`);

/**
 * Candado de contabilizar de la empresa (dura lo que la transacción). Todo el que contabiliza lo toma ANTES de leer el
 * inicio con bloqueo: el orden es siempre candado y luego inicio, así dos transacciones no se esperan en cruz.
 */
export async function tomarCandadoDeContabilizar(): Promise<void> {
  await transaccionEnCurso().execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`contabilidad.contabilizar:${contextoEnCurso().empresaId}`}, 0))`,
  );
}

/** La tabla tiene seguridad por empresa (RLS): solo se ven y se escriben los hechos de la empresa activa. */
export class RepositorioDeHechosDrizzle implements RepositorioDeHechos {
  async bloquearContabilizacion(): Promise<void> {
    await tomarCandadoDeContabilizar();
  }

  async buscarBloqueando(eventoId: string): Promise<HechoGuardado | null> {
    const tx = transaccionEnCurso();
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`contabilidad.hecho:${contextoEnCurso().empresaId}:${eventoId}`}, 0))`,
    );
    const [fila] = await tx
      .select({
        eventoId: hechos.eventoId,
        estado: hechos.estado,
        intentos: hechos.intentos,
        nombre: hechos.nombre,
        fechaDelHecho: hechos.fechaDelHecho,
        errorCodigo: hechos.errorCodigo,
        aperturaVista: hechos.aperturaVista,
      })
      .from(hechos)
      .where(eq(hechos.eventoId, eventoId));
    return fila ?? null;
  }

  async anotar(hecho: HechoPorAnotar): Promise<void> {
    const valores = { ...this.valoresDe(hecho), avisoCodigo: hecho.avisoCodigo ?? null };
    await transaccionEnCurso()
      .insert(hechos)
      .values({ ...valores, empresaId: contextoEnCurso().empresaId })
      .onConflictDoUpdate({
        target: [hechos.empresaId, hechos.eventoId],
        set: { ...valores, intentos: sql`${hechos.intentos} + 1`, procesadoEn: sql`now()` },
      });
  }

  async resolver(hecho: HechoPorAnotar): Promise<void> {
    await transaccionEnCurso()
      .update(hechos)
      .set({ ...this.valoresDe(hecho), procesadoEn: sql`now()` })
      .where(eq(hechos.eventoId, hecho.eventoId));
  }

  async ponerAviso(eventoId: string, avisoCodigo: AvisoDelHecho): Promise<void> {
    await transaccionEnCurso().update(hechos).set({ avisoCodigo }).where(eq(hechos.eventoId, eventoId));
  }

  async volverAPendiente(eventoIds: readonly string[]): Promise<void> {
    if (eventoIds.length === 0) return;
    await transaccionEnCurso()
      .update(hechos)
      .set({ estado: 'pendiente', errorCodigo: null, errorDetalle: null })
      .where(inArray(hechos.eventoId, [...eventoIds]));
  }

  async reabrirLasAnulaciones(): Promise<void> {
    const sinPartidaDeCompra = and(
      eq(hechos.nombre, 'libro-de-compras.documento_anulado'),
      inArray(hechos.estado, ['anterior_al_inicio', 'sin_partida']),
      sinResolverAMano,
    );
    await transaccionEnCurso()
      .update(hechos)
      .set({ estado: 'pendiente', errorCodigo: null, errorDetalle: null, avisoCodigo: null })
      .where(or(eq(hechos.errorCodigo, CODIGO_DE_LO_RECOGIDO_POR_REVISAR), sinPartidaDeCompra));
  }

  async reabrirLosSinPartida(): Promise<void> {
    await transaccionEnCurso()
      .update(hechos)
      .set({ estado: 'pendiente', errorCodigo: null, errorDetalle: null, avisoCodigo: null })
      .where(and(inArray(hechos.estado, ['anterior_al_inicio', 'sin_partida']), sinResolverAMano));
  }

  private valoresDe(hecho: HechoPorAnotar) {
    return {
      eventoId: hecho.eventoId,
      nombre: hecho.nombre,
      fechaDelHecho: hecho.fechaDelHecho,
      estado: hecho.estado,
      errorCodigo: hecho.errorCodigo ?? null,
      errorDetalle: hecho.errorDetalle ?? null,
      aperturaVista: hecho.aperturaVista,
    };
  }
}

function condicionesDe(filtro: FiltroDeHechos): SQL | undefined {
  return and(
    filtro.estado ? eq(hechos.estado, filtro.estado) : undefined,
    filtro.nombre ? eq(hechos.nombre, filtro.nombre) : undefined,
    filtro.desde ? gte(hechos.fechaDelHecho, filtro.desde) : undefined,
    filtro.hasta ? lte(hechos.fechaDelHecho, filtro.hasta) : undefined,
  );
}

export class ConsultasDeHechosDrizzle implements ConsultasDeHechos {
  async listar(filtro: FiltroDeHechos): Promise<PaginaDeHechosDto> {
    const donde = condicionesDe(filtro);
    const tx = transaccionEnCurso();
    const [{ total } = { total: 0 }] = await tx.select({ total: count() }).from(hechos).where(donde);
    const filas = await tx
      .select()
      .from(hechos)
      .where(donde)
      .orderBy(desc(hechos.procesadoEn), desc(hechos.fechaDelHecho))
      .limit(filtro.tamano)
      .offset((filtro.pagina - 1) * filtro.tamano);
    return {
      total,
      elementos: filas.map(({ empresaId: _empresa, procesadoEn, ...fila }) => ({
        ...fila,
        procesadoEn: procesadoEn.toISOString(),
      })),
    };
  }
}
