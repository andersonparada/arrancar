import { and, eq, sql } from 'drizzle-orm';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import {
  transaccionEnCurso,
  contextoEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CatalogoDeCaja, ConceptoDeCaja, MedioDeCaja } from '../../aplicacion/puertos/puertos-de-movimientos.js';
import { conceptosDeCaja, mediosDePago } from './catalogos-de-caja.tablas.js';

/** Si el nombre ya lo tiene un concepto de gasto, el reflejo del tránsito usa el segundo. */
const NOMBRES_DE_TRANSITO = ['Efectivo en tránsito', 'Efectivo en tránsito (reflejo)'];

const normalizar = (nombre: string): string =>
  nombre
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const NORMALIZADOS_DE_TRANSITO = new Set(NOMBRES_DE_TRANSITO.map(normalizar));

const esDeTransito = (nombre: string, tipo: string): boolean =>
  tipo === 'ingreso' && NORMALIZADOS_DE_TRANSITO.has(normalizar(nombre));

const nombreNormalizadoDe = (nombre: string) => sql`core.nombre_normalizado(${nombre})`;

/** Los medios y conceptos de la empresa (RLS por empresa). */
export class CatalogoDeCajaDrizzle implements CatalogoDeCaja {
  async medio(id: string): Promise<MedioDeCaja | null> {
    const [fila] = await transaccionEnCurso().select().from(mediosDePago).where(eq(mediosDePago.id, id));
    if (!fila) return null;
    const clase = fila.esEfectivo ? 'efectivo' : fila.claveDeSistema === 'cheque' ? 'cheque' : 'otro';
    return { id: fila.id, clase, activo: fila.activo };
  }

  async concepto(id: string): Promise<ConceptoDeCaja | null> {
    const [fila] = await transaccionEnCurso().select().from(conceptosDeCaja).where(eq(conceptosDeCaja.id, id));
    if (!fila) return null;
    return { id: fila.id, tipo: fila.tipo, activo: fila.activo, esDeSistema: esDeTransito(fila.nombre, fila.tipo) };
  }

  /** Se reconoce por su nombre sin importar tildes ni mayúsculas, y solo si es de ingreso. */
  async conceptoDeTransito(): Promise<string> {
    for (const nombre of NOMBRES_DE_TRANSITO) {
      const existente = await this.buscarConceptoDeTransito(nombre);
      if (existente) return existente;
      await this.crearConceptoDeTransito(nombre);
      const creado = await this.buscarConceptoDeTransito(nombre);
      if (creado) return creado;
    }
    throw new Error('No se pudo preparar el concepto «Efectivo en tránsito».');
  }

  private async crearConceptoDeTransito(nombre: string): Promise<void> {
    await transaccionEnCurso()
      .insert(conceptosDeCaja)
      .values({ empresaId: contextoEnCurso().empresaId, nombre, tipo: 'ingreso' })
      .onConflictDoNothing();
  }

  private async buscarConceptoDeTransito(nombre: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: conceptosDeCaja.id })
      .from(conceptosDeCaja)
      .where(
        and(
          sql`${nombreNormalizado(conceptosDeCaja.nombre)} = ${nombreNormalizadoDe(nombre)}`,
          eq(conceptosDeCaja.tipo, 'ingreso'),
        ),
      );
    return fila?.id ?? null;
  }
}
