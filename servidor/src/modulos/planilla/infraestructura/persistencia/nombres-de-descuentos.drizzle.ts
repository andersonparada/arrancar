import { eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { descuentosProgramados } from './descuentos-programados.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type Fila = typeof descuentosProgramados.$inferSelect;

/**
 * Los nombres que acompañan a cada descuento: a quién se le descuenta y el beneficiario. Solo el nombre: quien ve
 * descuentos no gana con esto la ficha del trabajador.
 */
export async function nombresDeDescuentos(filas: readonly Fila[]) {
  const beneficiarios = await nombresDeTerceros(
    filas.flatMap((fila) => (fila.beneficiarioTerceroId ? [fila.beneficiarioTerceroId] : [])),
  );
  const personas = await nombresDeTrabajadores(filas.map((fila) => fila.trabajadorId));
  return (fila: Fila) => {
    const id = fila.beneficiarioTerceroId;
    const nombre = id ? beneficiarios.get(id) : undefined;
    return {
      beneficiario: id && nombre ? { id, nombre } : null,
      trabajadorNombre: personas.get(fila.trabajadorId) ?? null,
    };
  };
}

async function nombresDeTerceros(ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const encontrados = await transaccionEnCurso()
    .select({ id: terceros.id, nombre: terceros.nombreMostrar })
    .from(terceros)
    .where(inArray(terceros.id, [...new Set(ids)]));
  return new Map(encontrados.map(({ id, nombre }) => [id, nombre]));
}

async function nombresDeTrabajadores(ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const encontrados = await transaccionEnCurso()
    .select({ id: trabajadores.id, nombre: terceros.nombreMostrar })
    .from(trabajadores)
    .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
    .where(inArray(trabajadores.id, [...new Set(ids)]));
  return new Map(encontrados.map(({ id, nombre }) => [id, nombre]));
}
