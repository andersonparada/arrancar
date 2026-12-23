import { and, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { condonaciones } from './condonaciones.tablas.js';
import { entregasDeAnticipos } from './entregas-de-anticipos.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

/** La entrega vigente del efectivo de cada anticipo: quién la marcó o, sin marcar, que sigue pendiente. */
export async function entregasVigentes(ids: string[]): Promise<Map<string, { entregadoPor: string | null }>> {
  if (ids.length === 0) return new Map();
  const filas = await transaccionEnCurso()
    .select({ id: entregasDeAnticipos.descuentoId, entregadoPor: entregasDeAnticipos.entregadoPor })
    .from(entregasDeAnticipos)
    .where(and(inArray(entregasDeAnticipos.descuentoId, ids), entregasDeAnticipos.vigente));
  return new Map(filas.map(({ id, entregadoPor }) => [id, { entregadoPor }]));
}

/** Los descuentos con una condonación vigente. */
export async function condonados(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const filas = await transaccionEnCurso()
    .select({ id: condonaciones.descuentoId })
    .from(condonaciones)
    .where(and(inArray(condonaciones.descuentoId, ids), eq(condonaciones.estado, 'vigente')));
  return new Set(filas.map(({ id }) => id));
}

/** Las personas con alguna relación terminada y ninguna abierta. */
export async function sinRelacionAbierta(personas: string[]): Promise<Set<string>> {
  if (personas.length === 0) return new Set();
  const filas = await transaccionEnCurso()
    .select({ id: relacionesLaborales.trabajadorId, fin: relacionesLaborales.fechaDeFin })
    .from(relacionesLaborales)
    .where(inArray(relacionesLaborales.trabajadorId, personas));
  const abiertas = new Set(filas.filter(({ fin }) => fin === null).map(({ id }) => id));
  return new Set(filas.map(({ id }) => id).filter((id) => !abiertas.has(id)));
}
