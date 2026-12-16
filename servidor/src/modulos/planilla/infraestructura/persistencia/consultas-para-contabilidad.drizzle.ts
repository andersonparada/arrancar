import { asc, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { ConsultasParaContabilidad } from '../../aplicacion/puertos/puertos-de-provisiones.js';
import { conceptos } from './conceptos.tablas.js';

/** Lo que Contabilidad puede enlazar de Planilla: los conceptos y las localidades de la empresa (RLS por empresa). */
export class ConsultasParaContabilidadDrizzle implements ConsultasParaContabilidad {
  async conceptosParaEnlazar(naturalezas?: readonly string[]) {
    const consulta = transaccionEnCurso()
      .select({ id: conceptos.id, nombre: conceptos.nombre, activo: conceptos.activo })
      .from(conceptos);
    const filas = await (
      naturalezas ? consulta.where(inArray(conceptos.naturaleza, [...naturalezas] as never)) : consulta
    ).orderBy(asc(conceptos.ordenEnRecibo), asc(conceptos.nombre));
    return filas;
  }

  async localidadesParaEnlazar() {
    return transaccionEnCurso()
      .select({ id: localidades.id, nombre: localidades.nombre, activo: localidades.activo })
      .from(localidades)
      .orderBy(asc(localidades.nombre));
  }

  async nombresDeTerceros(ids: readonly string[]) {
    if (ids.length === 0) return new Map<string, string>();
    const filas = await transaccionEnCurso()
      .select({ id: terceros.id, nombre: terceros.nombreMostrar })
      .from(terceros)
      .where(inArray(terceros.id, [...ids]));
    return new Map(filas.map(({ id, nombre }) => [id, nombre]));
  }
}
