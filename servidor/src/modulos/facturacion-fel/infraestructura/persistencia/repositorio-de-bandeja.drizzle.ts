import { randomUUID } from 'node:crypto';
import { and, asc, count, desc, eq, inArray, isNull, lte, min, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { FilaDeLaBandeja, RepositorioDeBandeja } from '../../aplicacion/puertos/repositorio-de-bandeja.js';
import type { Intento, Tomada } from '../../aplicacion/puertos/repositorio-del-envio.js';
import { conexiones } from './conexiones.tablas.js';
import { intentos } from './contenidos.tablas.js';
import { solicitudes as s } from './solicitudes.tablas.js';

const columnas = {
  id: s.id,
  operacion: s.operacion,
  clase: s.clase,
  tipoDte: s.tipoDte,
  estado: s.estado,
  motivoDeRevision: s.motivoDeRevision,
  camposConDiferencias: s.camposConDiferencias,
  intentos: s.intentos,
  recursoDueno: s.recursoDueno,
  documentoDuenoId: s.documentoDuenoId,
  autorizacion: s.autorizacion,
  serie: s.serie,
  numero: s.numero,
  codigoDeRechazo: s.codigoDeRechazo,
  motivoDeRechazo: s.motivoDeRechazo,
  captura: s.captura,
  aceptacion: s.aceptacion,
  autoaprobada: s.autoaprobada,
  proximoIntentoEn: s.proximoIntentoEn,
  enviadaEn: s.enviadaEn,
  solicitadaPorId: s.solicitadaPor,
  esDePractica: conexiones.esDePractica,
  emitidoEn: s.emitidoEn,
  creadoEn: s.creadoEn,
  errorDeEntrega: s.errorDeEntrega,
  motivoDeLaSat: s.motivoDeLaSat,
  solicitadaPor: usuarios.usuario,
  conexion: conexiones.nombre,
};

const sinTurno = () => or(isNull(s.tomaId), lte(s.tomadaHasta, sql`now()`));

/** Lo que todavía espera algo del motor: enviarse, consultarse, leerse o entregarse. */
const esperando = () =>
  or(
    inArray(s.estado, ['pendiente', 'incierta', 'recibida']),
    and(inArray(s.estado, ['certificada', 'rechazada']), isNull(s.entregadaAlDuenoEn), eq(s.clase, 'documento')),
  );

const consulta = () =>
  transaccionEnCurso()
    .select(columnas)
    .from(s)
    .innerJoin(conexiones, eq(conexiones.id, s.conexionId))
    .innerJoin(usuarios, eq(usuarios.id, s.solicitadaPor));

export class RepositorioDeBandejaDrizzle implements RepositorioDeBandeja {
  async listar(estado?: string): Promise<FilaDeLaBandeja[]> {
    const filas = await consulta()
      .where(estado ? eq(s.estado, estado) : undefined)
      .orderBy(desc(s.creadoEn), desc(s.id))
      .limit(200);
    return filas as FilaDeLaBandeja[];
  }

  async buscar(id: string): Promise<FilaDeLaBandeja | null> {
    const [fila] = await consulta().where(eq(s.id, id));
    return (fila as FilaDeLaBandeja | undefined) ?? null;
  }

  async intentosDe(id: string): Promise<Intento[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(intentos)
      .where(eq(intentos.solicitudId, id))
      .orderBy(asc(intentos.numero));
    return filas.map(({ numero, accion, empezoEn, duracionMs, resultado, codigo, mensaje }) => ({
      numero,
      accion: accion as Intento['accion'],
      empezoEn,
      duracionMs,
      resultado,
      codigo: codigo ?? undefined,
      mensaje: mensaje ?? undefined,
    }));
  }

  async apurar(id: string): Promise<boolean> {
    const hechas = await transaccionEnCurso()
      .update(s)
      .set({ proximoIntentoEn: sql`now()` })
      .where(and(eq(s.id, id), esperando(), sinTurno()))
      .returning({ id: s.id });
    return hechas.length > 0;
  }

  async sinCertificar(): Promise<{ cuantas: number; desde: Date | null }> {
    const [fila] = await transaccionEnCurso()
      .select({ cuantas: count(), desde: min(s.creadoEn) })
      .from(s)
      .where(and(eq(s.clase, 'documento'), inArray(s.estado, ['pendiente', 'enviando', 'incierta', 'recibida'])));
    return { cuantas: fila?.cuantas ?? 0, desde: fila?.desde ?? null };
  }

  async autorizarReenvio(
    id: string,
    { usuarioId, autoaprobada }: { usuarioId: string; autoaprobada: boolean },
  ): Promise<boolean> {
    const tx = transaccionEnCurso();
    // Dos pasos porque «en revisión» no va directo a «incierta»: pasa por «enviando». El primero decide quién gana.
    const sinRespuesta = and(eq(s.id, id), eq(s.estado, 'en_revision'), eq(s.motivoDeRevision, 'sin_respuesta'));
    const ganadas = await tx
      .update(s)
      .set({ estado: 'enviando', motivoDeRevision: null })
      .where(and(sinRespuesta, sinTurno()))
      .returning({ id: s.id });
    if (ganadas.length === 0) return false;
    await tx
      .update(s)
      .set({ estado: 'incierta', reenvioAutorizadoPor: usuarioId, autoaprobada, proximoIntentoEn: sql`now()` })
      .where(eq(s.id, id));
    return true;
  }

  async tomarParaResolver(id: string): Promise<Tomada | null> {
    const tomaId = randomUUID();
    const [fila] = await transaccionEnCurso()
      .update(s)
      .set({ tomaId, tomadaHasta: sql`now() + interval '1 minute'` })
      .where(and(eq(s.id, id), eq(s.estado, 'en_revision'), sinTurno()))
      .returning();
    if (!fila) return null;
    const { empresaId, cuentaId, solicitadaPor, operacion } = fila;
    const datos = { id, empresaId, cuentaId, solicitadaPor, tomaId, operacion: operacion as Tomada['operacion'] };
    return { ...datos, accion: 'leer' };
  }
}
