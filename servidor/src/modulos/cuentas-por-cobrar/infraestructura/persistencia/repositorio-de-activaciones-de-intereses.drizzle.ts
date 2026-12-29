import { desc } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { Activacion, RepositorioDeActivaciones } from '../../aplicacion/puertos/puertos-de-intereses.js';
import { activacionesDeIntereses as tabla } from './intereses.tablas.js';

export class RepositorioDeActivacionesDrizzle implements RepositorioDeActivaciones {
  async ultima(): Promise<Activacion | null> {
    const [fila] = await transaccionEnCurso().select().from(tabla).orderBy(desc(tabla.creadoEn)).limit(1);
    if (!fila) return null;
    const { encendido, motivo, versionDelAviso, creadoEn } = fila;
    return { encendido, motivo, versionDelAviso, registradaEn: creadoEn };
  }

  async registrar(activacion: Omit<Activacion, 'registradaEn'>): Promise<void> {
    await transaccionEnCurso()
      .insert(tabla)
      .values({ ...activacion, empresaId: deLaTransaccion.empresa() });
  }
}
