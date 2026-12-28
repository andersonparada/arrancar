import { eq } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioRazas } from '../../aplicacion/puertos/repositorio-razas.js';
import type { Especie } from '../../dominio/especies.js';
import type { Raza, RazaId } from '../../dominio/raza.js';
import { mapeadorDeRaza } from './raza.mapeador.js';
import { razas, razasSembradas } from './razas.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioRazasDrizzle implements RepositorioRazas {
  async buscar(id: RazaId): Promise<Raza | null> {
    const [fila] = await transaccionEnCurso().select().from(razas).where(eq(razas.id, id.valor));
    return fila ? mapeadorDeRaza.aEntidad(fila) : null;
  }

  async agregar(raza: Raza): Promise<void> {
    await transaccionEnCurso().insert(razas).values(mapeadorDeRaza.aFila(raza));
  }

  async guardar(raza: Raza): Promise<void> {
    await transaccionEnCurso().update(razas).set(mapeadorDeRaza.aFila(raza)).where(eq(razas.id, raza.id.valor));
  }

  async eliminar(raza: Raza): Promise<void> {
    await transaccionEnCurso().delete(razas).where(eq(razas.id, raza.id.valor));
  }

  async especiesConRazas(): Promise<Especie[]> {
    const filas = await transaccionEnCurso().selectDistinct({ especie: razas.especie }).from(razas);
    return filas.map((fila) => fila.especie as Especie);
  }

  async sembrar(nuevas: readonly Raza[]): Promise<void> {
    if (nuevas.length === 0) return;
    const filas = nuevas.map((raza) => mapeadorDeRaza.aFila(raza));
    await transaccionEnCurso().insert(razas).values(filas).onConflictDoNothing();
  }

  async especiesSembradas(): Promise<Especie[]> {
    const filas = await transaccionEnCurso().select({ especie: razasSembradas.especie }).from(razasSembradas);
    return filas.map((fila) => fila.especie);
  }

  async marcarSembradas(especies: readonly Especie[]): Promise<void> {
    if (especies.length === 0) return;
    const empresaId = deLaTransaccion.empresa();
    await transaccionEnCurso()
      .insert(razasSembradas)
      .values(especies.map((especie) => ({ empresaId, especie })))
      .onConflictDoNothing();
  }
}
