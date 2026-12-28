import { asc, eq, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { InstalacionDto } from '../../aplicacion/dto/instalacion.dto.js';
import type { ConsultasInstalaciones } from '../../aplicacion/puertos/consultas-instalaciones.js';
import type { UsoDeInstalacion } from '../../dominio/instalacion.js';
import { instalaciones } from './instalaciones.tablas.js';
import { lotes } from './lotes.tablas.js';
import { cabezasEnInstalacion } from './ocupacion-de-instalaciones.js';

const columnas = {
  id: instalaciones.id,
  localidadId: instalaciones.localidadId,
  localidadNombre: localidades.nombre,
  nombre: instalaciones.nombre,
  tipo: instalaciones.tipo,
  capacidad: instalaciones.capacidad,
  activo: instalaciones.activo,
  cabezas: cabezasEnInstalacion(instalaciones.id),
};

export class ConsultasInstalacionesDrizzle implements ConsultasInstalaciones {
  listar(): Promise<InstalacionDto[]> {
    return this.consulta().orderBy(asc(localidades.nombre), asc(instalaciones.nombre), asc(instalaciones.id));
  }

  async obtener(instalacionId: string): Promise<InstalacionDto> {
    const [fila] = await this.consulta().where(eq(instalaciones.id, instalacionId));
    if (!fila) throw new RecursoNoEncontrado('La instalación');
    return fila;
  }

  async uso(instalacionId: string): Promise<UsoDeInstalacion> {
    const [fila] = await transaccionEnCurso()
      .select({
        lotes: sql<number>`count(*)::int`,
        abiertos: sql<number>`(count(*) filter (where ${lotes.estado} = 'abierto'))::int`,
      })
      .from(lotes)
      .where(eq(lotes.instalacionId, instalacionId));
    return fila!;
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(instalaciones)
      .innerJoin(localidades, eq(localidades.id, instalaciones.localidadId));
  }
}
