import { and, asc, eq, isNull, ne, notExists } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { activos } from '../../../activos-fijos/infraestructura/persistencia/activos.tablas.js';
import type {
  ActivoExistente,
  ActivoLigable,
  ActivosExistentes,
  ActivosLigables,
} from '../../aplicacion/puertos/carga-inicial.js';
import { plantaciones } from './plantaciones.tablas.js';

/**
 * Los activos de Activos fijos que Cultivos lee (`usaTablasDe`, solo lectura): su estado y el módulo que los creó. La
 * seguridad por empresa (RLS) limita lo que se ve.
 */
export class ActivosExistentesDrizzle implements ActivosExistentes, ActivosLigables {
  ligables(): Promise<ActivoLigable[]> {
    const transaccion = transaccionEnCurso();
    const conPlantacion = transaccion
      .select({ id: plantaciones.id })
      .from(plantaciones)
      .where(eq(plantaciones.activoFijoId, activos.id));
    return transaccion
      .select({ id: activos.id, codigo: activos.codigo, descripcion: activos.descripcion })
      .from(activos)
      .where(
        and(
          eq(activos.tipoDeRegistro, 'activo'),
          ne(activos.estado, 'dado_de_baja'),
          isNull(activos.moduloDeOrigen),
          notExists(conPlantacion),
        ),
      )
      .orderBy(asc(activos.descripcion), asc(activos.codigo));
  }

  async buscar(activoId: string): Promise<ActivoExistente | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        id: activos.id,
        descripcion: activos.descripcion,
        tipoDeRegistro: activos.tipoDeRegistro,
        estado: activos.estado,
        moduloDeOrigen: activos.moduloDeOrigen,
      })
      .from(activos)
      .where(eq(activos.id, activoId));
    return fila ?? null;
  }

  async plantacionDelActivo(activoId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: plantaciones.id })
      .from(plantaciones)
      .where(eq(plantaciones.activoFijoId, activoId));
    return fila?.id ?? null;
  }
}
