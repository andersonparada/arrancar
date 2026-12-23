import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type * as puertos from '../../aplicacion/puertos/puertos-de-dias.js';
import { asistenciasDelDia, diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';
import { revisionesDelDia } from './revisiones-y-borradores-del-dia.tablas.js';
import { renglonesDelDia, tarjetasDelDia } from './tarjetas-del-dia.tablas.js';

/** Cada tabla del día se escribe con una sola inserción. */
export class RepositorioDeDiasDrizzle implements puertos.RepositorioDeDias {
  async insertar(fila: puertos.FilaDeDia): Promise<boolean> {
    const insertadas = await transaccionEnCurso()
      .insert(diasDeCuadrilla)
      .values(fila)
      .onConflictDoNothing()
      .returning({ id: diasDeCuadrilla.id });
    return insertadas.length === 1;
  }

  async agregarAsistencias(filas: puertos.FilaDeAsistencia[]): Promise<void> {
    if (filas.length > 0) await transaccionEnCurso().insert(asistenciasDelDia).values(filas);
  }

  async agregarTarjetas(filas: puertos.FilaDeTarjeta[]): Promise<void> {
    if (filas.length > 0) await transaccionEnCurso().insert(tarjetasDelDia).values(filas);
  }

  async agregarRenglones(filas: puertos.FilaDeRenglon[]): Promise<void> {
    if (filas.length > 0) await transaccionEnCurso().insert(renglonesDelDia).values(filas);
  }

  async agregarRevisiones(filas: puertos.FilaDeRevision[]): Promise<void> {
    if (filas.length > 0) await transaccionEnCurso().insert(revisionesDelDia).values(filas);
  }
}
