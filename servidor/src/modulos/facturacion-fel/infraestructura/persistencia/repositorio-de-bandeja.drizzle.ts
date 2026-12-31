import { randomUUID } from 'node:crypto';
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lte, min, or, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type {
  CuantasDesde,
  FilaDeLaBandeja,
  ListaDeLaBandeja,
  RepositorioDeBandeja,
} from '../../aplicacion/puertos/repositorio-de-bandeja.js';
import { CODIGO_DE_PERIODO_DECLARADO } from '../../dominio/solicitud/bandeja.js';
import type { Intento, Tomada } from '../../aplicacion/puertos/repositorio-del-envio.js';
import { conexiones } from './conexiones.tablas.js';
import { intentos } from './contenidos.tablas.js';
import { solicitudes as s } from './solicitudes.tablas.js';

const conConstancia = sql<boolean>`${s.operacion} = 'anular' and ${s.captura} = 'manual' and ${s.pdfArchivoId} is not null`;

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
  codigoDeErrorDeEntrega: s.codigoDeErrorDeEntrega,
  motivoDeLaSat: s.motivoDeLaSat,
  solicitadaPor: usuarios.usuario,
  conexion: conexiones.nombre,
  conexionDetenida: sql<boolean>`${conexiones.detenidaEn} is not null`,
  tieneConstancia: conConstancia,
  anulada: sql<boolean>`${s.anuladoEn} is not null`,
  entregada: sql<boolean>`${s.entregadaAlDuenoEn} is not null`,
  sustituida: sql<boolean>`${s.sustituidaEn} is not null or ${s.rechazoResuelto} is not null`,
  atendida: sql<boolean>`${s.atendidaEn} is not null`,
};

const sinTurno = () => or(isNull(s.tomaId), lte(s.tomadaHasta, sql`now()`));

/** Lo que todavía espera algo del motor: enviarse, consultarse, leerse o entregarse. */
const esperando = () =>
  or(
    inArray(s.estado, ['pendiente', 'incierta', 'recibida']),
    and(inArray(s.estado, ['certificada', 'rechazada']), isNull(s.entregadaAlDuenoEn), eq(s.clase, 'documento')),
  );

/** Las terminadas que se enseñan; lo que falta por resolver se trae completo. */
const TERMINADAS_A_LA_VISTA = 200;

/** Lo que todavía no terminó: nunca se recorta, o nadie podría resolverlo. */
const sinTerminar = () =>
  or(
    inArray(s.estado, ['pendiente', 'enviando', 'incierta', 'recibida', 'en_revision']),
    // La sustituida ya no pide nada: la que la reemplaza va por su cuenta.
    and(eq(s.aceptacion, 'rechazada'), isNull(s.sustituidaEn), isNull(s.rechazoResuelto)),
    and(isNotNull(s.motivoDeLaSat), isNull(s.sustituidaEn), isNull(s.rechazoResuelto)),
    and(
      eq(s.clase, 'documento'),
      or(
        and(eq(s.estado, 'rechazada'), isNull(s.atendidaEn)),
        isNotNull(s.errorDeEntrega),
        and(eq(s.estado, 'certificada'), isNull(s.entregadaAlDuenoEn)),
      ),
    ),
  )!;

const consulta = () =>
  transaccionEnCurso()
    .select(columnas)
    .from(s)
    .innerJoin(conexiones, eq(conexiones.id, s.conexionId))
    .innerJoin(usuarios, eq(usuarios.id, s.solicitadaPor));

async function documentosEn(estados: string[]): Promise<CuantasDesde> {
  const [fila] = await transaccionEnCurso()
    .select({ cuantas: count(), desde: min(s.creadoEn) })
    .from(s)
    .where(and(eq(s.clase, 'documento'), inArray(s.estado, estados)));
  return { cuantas: fila?.cuantas ?? 0, desde: fila?.desde ?? null };
}

export class RepositorioDeBandejaDrizzle implements RepositorioDeBandeja {
  async listar(estado?: string): Promise<ListaDeLaBandeja> {
    const delEstado: SQL | undefined = estado ? eq(s.estado, estado) : undefined;
    const porAtender = await consulta().where(and(delEstado, sinTerminar())).orderBy(asc(s.creadoEn), asc(s.id));
    // «is not true» y no «not»: con la aceptación vacía, «not» daría nulo y escondería la fila.
    const terminadas = await consulta()
      .where(and(delEstado, sql`(${sinTerminar()}) is not true`))
      .orderBy(desc(s.creadoEn), desc(s.id))
      .limit(TERMINADAS_A_LA_VISTA + 1);
    const filas = [...porAtender, ...terminadas.slice(0, TERMINADAS_A_LA_VISTA)] as FilaDeLaBandeja[];
    return { filas, hayMasTerminadas: terminadas.length > TERMINADAS_A_LA_VISTA };
  }

  async buscar(id: string): Promise<FilaDeLaBandeja | null> {
    const [fila] = await consulta().where(eq(s.id, id));
    return (fila as FilaDeLaBandeja | undefined) ?? null;
  }

  async constanciaDe(id: string): Promise<{ archivoId: string; conexionId: string } | null> {
    const [fila] = await transaccionEnCurso()
      .select({ archivoId: s.pdfArchivoId, conexionId: s.conexionId })
      .from(s)
      .where(and(eq(s.id, id), conConstancia));
    return fila?.archivoId ? { archivoId: fila.archivoId, conexionId: fila.conexionId } : null;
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

  async declararElMes(id: string, { usuarioId, motivo }: { usuarioId: string; motivo: string }): Promise<boolean> {
    const faltaPorElMes = and(
      eq(s.id, id),
      eq(s.estado, 'certificada'),
      isNull(s.entregadaAlDuenoEn),
      eq(s.codigoDeErrorDeEntrega, CODIGO_DE_PERIODO_DECLARADO),
    );
    const hechas = await transaccionEnCurso()
      .update(s)
      .set({ mesDeclaradoMotivo: motivo, mesDeclaradoPor: usuarioId, proximoIntentoEn: sql`now()` })
      .where(and(faltaPorElMes, sinTurno()))
      .returning({ id: s.id });
    return hechas.length > 0;
  }

  sinCertificar(): Promise<CuantasDesde> {
    return documentosEn(['pendiente', 'enviando', 'incierta', 'recibida']);
  }

  enRevision(): Promise<CuantasDesde> {
    return documentosEn(['en_revision']);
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
