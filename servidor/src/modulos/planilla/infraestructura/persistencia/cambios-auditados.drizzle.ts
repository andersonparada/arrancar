import { and, eq, gt, inArray, sql, type SQL } from 'drizzle-orm';
import { filtroDeAuditoria } from '../../../core/bitacora/filtro-de-auditoria.js';
import { auditoria } from '../../../core/compartido/infraestructura/persistencia/auditoria.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { condiciones } from './condiciones.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

/** Lo que cada consulta de cambios devuelve para armar un cambio de la ficha. */
export interface FilaDeCambio {
  trabajadorId: string;
  nombre: string;
  localidadId: string | null;
  usuarioId: string | null;
  en: Date | null;
  referenciaId: string | null;
}

/** Las columnas que todas las consultas comparten: la persona, su localidad y el nombre. */
export const persona = {
  trabajadorId: trabajadores.id,
  nombre: terceros.nombreMostrar,
  localidadId: trabajadores.localidadId,
};

/** Qué se lee y quién mira: sin el permiso del recurso sensible (S15) no se entrega quién ni cuándo lo cambió. */
export interface OpcionesDeLectura {
  desde: string | null;
  permisos: ReadonlySet<string>;
}

const despuesDeLaFecha = (desde: string | null): SQL | undefined =>
  desde === null ? undefined : gt(auditoria.creadoEn, new Date(desde));

/**
 * Quien creó o corrigió cada condición (salario, conceptos y vigencia) de las personas desde la fecha. Se lee la auditoría,
 * que guarda a todos los que tocaron la condición y no solo al último (S1): si alguien sube un salario y otra persona toca
 * después la misma condición, el primero sigue siendo interviniente.
 */
export async function condicionesAuditadas(ids: string[], opciones: OpcionesDeLectura): Promise<FilaDeCambio[]> {
  const { desde, permisos } = opciones;
  if (!filtroDeAuditoria.puedeVer('planilla.condiciones', permisos)) return [];
  return transaccionEnCurso()
    .select({ ...persona, usuarioId: auditoria.usuarioId, en: auditoria.creadoEn, referenciaId: condiciones.id })
    .from(auditoria)
    .innerJoin(condiciones, sql`${condiciones.id}::text = ${auditoria.registroId}`)
    .innerJoin(relacionesLaborales, eq(relacionesLaborales.id, condiciones.relacionId))
    .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
    .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
    .where(
      and(
        eq(auditoria.recurso, 'planilla.condiciones'),
        inArray(auditoria.accion, ['crear', 'corregir']),
        inArray(trabajadores.id, ids),
        despuesDeLaFecha(desde),
      ),
    );
}

/** Quienes cambiaron la cuenta de pago de las personas desde la fecha: las correcciones de la ficha donde la cuenta cambió. */
export async function cuentasAuditadas(ids: string[], opciones: OpcionesDeLectura): Promise<FilaDeCambio[]> {
  const { desde, permisos } = opciones;
  if (!filtroDeAuditoria.puedeVer('planilla.trabajadores', permisos)) return [];
  const cambioLaCuenta = sql`(${auditoria.anterior} -> 'despues' ->> 'cuentaCambiadaEn') is distinct from (${auditoria.anterior} -> 'antes' ->> 'cuentaCambiadaEn')`;
  return transaccionEnCurso()
    .select({ ...persona, usuarioId: auditoria.usuarioId, en: auditoria.creadoEn, referenciaId: sql<null>`null` })
    .from(auditoria)
    .innerJoin(trabajadores, sql`${trabajadores.id}::text = ${auditoria.registroId}`)
    .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
    .where(
      and(
        eq(auditoria.recurso, 'planilla.trabajadores'),
        eq(auditoria.accion, 'corregir'),
        inArray(trabajadores.id, ids),
        cambioLaCuenta,
        despuesDeLaFecha(desde),
      ),
    );
}
