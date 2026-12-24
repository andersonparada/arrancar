import { and, asc, eq, inArray, isNotNull, or, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { AprobacionDto, SolicitudDetalladaDto } from '../../aplicacion/dto/solicitud-detallada.dto.js';
import { aprobacionesDeSolicitudes } from './aprobaciones-de-solicitudes.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { cuentasBancarias } from './cuentas-bancarias.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { mapeadorDeSolicitud } from './solicitud.mapeador.js';
import { solicitudes } from './solicitudes.tablas.js';
import { transferencias } from './transferencias.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';

export const solicitante = alias(usuarios, 'solicitante');
const quienResolvio = alias(usuarios, 'quien_resolvio');
export const cuentaDeOrigen = alias(cuentasBancarias, 'cuenta_de_origen');
export const cuentaDeDestino = alias(cuentasBancarias, 'cuenta_de_destino');

const nombreDe = (usuario: typeof solicitante) => sql<string>`btrim(${usuario.nombres} || ' ' || ${usuario.apellidos})`;

/** Lo que se pide de cada solicitud: su fila y los nombres que la pantalla necesita. */
const columnas = {
  solicitud: solicitudes,
  solicitadaPorNombre: nombreDe(solicitante),
  resueltaPorNombre: sql<string | null>`btrim(${quienResolvio.nombres} || ' ' || ${quienResolvio.apellidos})`,
  cuentaBancariaNombre: cuentaDeOrigen.nombre,
  cuentaDestinoNombre: cuentaDeDestino.nombre,
  conceptoNombre: conceptos.nombre,
  terceroNombre: terceros.nombreMostrar,
  movimientoAnulado: sql<boolean>`coalesce(
    ${movimientos.anuladoEn} is not null or ${movimientos.revertidoEn} is not null or ${transferencias.anuladaEn} is not null,
    false)`,
};

/** Las solicitudes con sus nombres; el filtro lo pone quien llama. */
export function solicitudesConNombres(filtro: SQL | undefined) {
  return transaccionEnCurso()
    .select(columnas)
    .from(solicitudes)
    .innerJoin(solicitante, eq(solicitante.id, solicitudes.creadoPor))
    .leftJoin(quienResolvio, eq(quienResolvio.id, solicitudes.resueltaPor))
    .innerJoin(cuentaDeOrigen, eq(cuentaDeOrigen.id, solicitudes.cuentaBancariaId))
    .leftJoin(cuentaDeDestino, eq(cuentaDeDestino.id, solicitudes.cuentaDestinoId))
    .leftJoin(conceptos, eq(conceptos.id, solicitudes.conceptoId))
    .leftJoin(movimientos, eq(movimientos.id, solicitudes.movimientoId))
    .leftJoin(transferencias, eq(transferencias.id, solicitudes.transferenciaId))
    .leftJoin(terceros, eq(terceros.id, solicitudes.terceroId))
    .where(filtro);
}

type FilaConNombres = Awaited<ReturnType<typeof solicitudesConNombres>>[number];

/** Quiénes aprobaron cada solicitud, en el orden en que lo hicieron. */
export async function aprobacionesPorSolicitud(ids: string[]): Promise<Map<string, AprobacionDto[]>> {
  const porSolicitud = new Map<string, AprobacionDto[]>();
  if (ids.length === 0) return porSolicitud;
  const filas = await transaccionEnCurso()
    .select({
      solicitudId: aprobacionesDeSolicitudes.solicitudId,
      usuarioId: aprobacionesDeSolicitudes.usuarioId,
      usuarioNombre: sql<string>`btrim(${usuarios.nombres} || ' ' || ${usuarios.apellidos})`,
      aprobadaEn: aprobacionesDeSolicitudes.aprobadaEn,
    })
    .from(aprobacionesDeSolicitudes)
    .innerJoin(usuarios, eq(usuarios.id, aprobacionesDeSolicitudes.usuarioId))
    .where(inArray(aprobacionesDeSolicitudes.solicitudId, ids))
    .orderBy(asc(aprobacionesDeSolicitudes.aprobadaEn));
  for (const { solicitudId, aprobadaEn, ...resto } of filas) {
    const lista = porSolicitud.get(solicitudId) ?? [];
    lista.push({ ...resto, aprobadaEn: aprobadaEn.toISOString() });
    porSolicitud.set(solicitudId, lista);
  }
  return porSolicitud;
}

/** Une la fila con sus aprobaciones y la deja como la ve la pantalla. */
export function aDetallada(fila: FilaConNombres, aprobaciones: AprobacionDto[]): SolicitudDetalladaDto {
  const { solicitud, ...nombres } = fila;
  return {
    ...mapeadorDeSolicitud.aDto({ ...solicitud, terceroNombre: nombres.terceroNombre }),
    ...nombres,
    solicitadaPor: solicitud.creadoPor!,
    solicitadaEn: solicitud.creadoEn.toISOString(),
    aprobaciones,
  };
}

/** La cuenta pedida es la de la que sale el dinero o, en una transferencia, la que lo recibe. */
export const enCualquierCuenta = (cuentaBancariaId: string) =>
  or(eq(solicitudes.cuentaBancariaId, cuentaBancariaId), eq(solicitudes.cuentaDestinoId, cuentaBancariaId));

export const sinLaReferenciaDelBanco = and(
  eq(solicitudes.estado, 'aprobada'),
  sql`${solicitudes.tipo} <> 'cheque'`,
  sql`${solicitudes.ejecutadaEn} is null`,
  isNotNull(solicitudes.resueltaEn),
  // Si lo ejecutado ya se anuló o se revirtió, ya no hay referencia que registrar.
  sql`not exists (select 1 from ${movimientos} where ${movimientos.id} = ${solicitudes.movimientoId}
    and (${movimientos.anuladoEn} is not null or ${movimientos.revertidoEn} is not null))`,
  sql`not exists (select 1 from ${transferencias} where ${transferencias.id} = ${solicitudes.transferenciaId}
    and ${transferencias.anuladaEn} is not null)`,
);
