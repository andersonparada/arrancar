import { and, asc, eq, gte, ne, not, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeMarcos } from '../../aplicacion/puertos/puertos-de-marcos.js';
import type { MarcoDesde } from '../../dominio/marcos/marco-vigente.js';
import { marcos } from './marcos.tablas.js';
import { partidas } from './partidas.tablas.js';
import { tomarCandadoDeContabilizar } from './repositorio-de-hechos.drizzle.js';

/** Las aperturas de los módulos no cuentan: las arma el inicio, no son partidas del ejercicio. */
const deAperturaDeModulo = sql`(${partidas.tipo} = 'apertura' and ${partidas.origenModulo} is not null)`;

const columnas = { desdeEjercicio: marcos.desdeEjercicio, marco: marcos.marco, edicion: marcos.edicion };

/** La tabla tiene seguridad por empresa (RLS): solo se ven los marcos de la empresa activa. */
export class RepositorioDeMarcosDrizzle implements RepositorioDeMarcos {
  async bloquearContabilizacion(): Promise<void> {
    await tomarCandadoDeContabilizar();
  }

  listar(): Promise<MarcoDesde[]> {
    return transaccionEnCurso().select(columnas).from(marcos).orderBy(asc(marcos.desdeEjercicio));
  }

  async obtener(desdeEjercicio: number): Promise<MarcoDesde | null> {
    const [fila] = await transaccionEnCurso()
      .select(columnas)
      .from(marcos)
      .where(eq(marcos.desdeEjercicio, desdeEjercicio))
      .limit(1);
    return fila ?? null;
  }

  async guardar(empresaId: string, fila: MarcoDesde): Promise<void> {
    const { desdeEjercicio, ...cambios } = fila;
    await transaccionEnCurso()
      .insert(marcos)
      .values({ empresaId, desdeEjercicio, ...cambios })
      .onConflictDoUpdate({
        target: [marcos.empresaId, marcos.desdeEjercicio],
        set: { ...cambios, actualizadoEn: sql`now()` },
      });
  }

  async hayPartidasDesde(ejercicio: number): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: partidas.id })
      .from(partidas)
      .where(
        and(
          eq(partidas.estado, 'contabilizada'),
          gte(partidas.ejercicio, ejercicio),
          not(deAperturaDeModulo),
          // El traslado de un año cerrado no impide elegir el marco del año en que cae.
          ne(partidas.tipo, 'traslado'),
        ),
      )
      .limit(1);
    return fila !== undefined;
  }
}
