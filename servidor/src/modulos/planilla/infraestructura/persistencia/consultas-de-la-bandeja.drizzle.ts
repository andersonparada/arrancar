import { eq, inArray, sql } from 'drizzle-orm';
import { nombreCompleto } from '../../../core/identidad/infraestructura/persistencia/consultas-usuarios.drizzle.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  AutorizacionDeEmbargo,
  ConsultasDeLaBandeja,
  ContextoDeAutorizacion,
} from '../../aplicacion/puertos/puertos-de-embargos.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { resolucionesDeEmbargos } from './resoluciones-de-embargos.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

const unicos = (ids: (string | null)[]): string[] => [...new Set(ids.filter((id): id is string => id !== null))];

async function ordenes(ids: string[]) {
  const filas = await transaccionEnCurso()
    .select({
      id: descuentosProgramados.id,
      clase: descuentosProgramados.clase,
      juzgado: descuentosProgramados.juzgado,
      expediente: descuentosProgramados.expediente,
      trabajadorNombre: terceros.nombreMostrar,
      registradaPor: descuentosProgramados.creadoPor,
      retenidoSinEntregar: sql<string>`planilla.retenido_sin_entregar(${descuentosProgramados.id})::text`,
    })
    .from(descuentosProgramados)
    .innerJoin(trabajadores, eq(trabajadores.id, descuentosProgramados.trabajadorId))
    .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
    .where(inArray(descuentosProgramados.id, ids));
  return new Map(filas.map(({ id, ...orden }) => [id, orden]));
}

async function nombres(ids: string[]): Promise<Map<string, string>> {
  const filas = await transaccionEnCurso()
    .select({ id: usuarios.id, nombre: nombreCompleto })
    .from(usuarios)
    .where(inArray(usuarios.id, ids));
  return new Map(filas.map(({ id, nombre }) => [id, nombre]));
}

async function registradores(ids: string[]): Promise<Map<string, string | null>> {
  if (ids.length === 0) return new Map();
  const filas = await transaccionEnCurso()
    .select({ id: resolucionesDeEmbargos.id, creadoPor: resolucionesDeEmbargos.creadoPor })
    .from(resolucionesDeEmbargos)
    .where(inArray(resolucionesDeEmbargos.id, ids));
  return new Map(filas.map(({ id, creadoPor }) => [id, creadoPor]));
}

export class ConsultasDeLaBandejaDrizzle implements ConsultasDeLaBandeja {
  async contexto(autorizaciones: readonly AutorizacionDeEmbargo[]): Promise<Map<string, ContextoDeAutorizacion>> {
    if (autorizaciones.length === 0) return new Map();
    const deOrden = await ordenes(unicos(autorizaciones.map((a) => a.descuentoId)));
    const personas = autorizaciones.flatMap((a) => [a.solicitadaPor, a.resueltaPor]);
    const registraron = [...deOrden.values()].map((orden) => orden.registradaPor);
    const usuariosDe = await nombres(unicos([...personas, ...registraron]));
    const autores = await registradores(unicos(autorizaciones.map((a) => a.resolucionId)));
    return new Map(
      autorizaciones.map((a) => {
        const { registradaPor, ...orden } = deOrden.get(a.descuentoId)!;
        const contexto = {
          ...orden,
          ordenRegistradaPorNombre: registradaPor ? (usuariosDe.get(registradaPor) ?? null) : null,
          solicitadaPorNombre: usuariosDe.get(a.solicitadaPor) ?? '',
          resueltaPorNombre: a.resueltaPor ? (usuariosDe.get(a.resueltaPor) ?? null) : null,
          resolucionRegistradaPor: a.resolucionId ? (autores.get(a.resolucionId) ?? null) : null,
        };
        return [a.id, contexto];
      }),
    );
  }
}
