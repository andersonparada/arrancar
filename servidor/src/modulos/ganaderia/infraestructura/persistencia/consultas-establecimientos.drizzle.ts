import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { EstablecimientoDto } from '../../aplicacion/dto/establecimiento.dto.js';
import type { ConsultasEstablecimientos } from '../../aplicacion/puertos/consultas-establecimientos.js';
import { mapeadorDeEstablecimiento } from './establecimiento.mapeador.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { establecimientos } from './establecimientos.tablas.js';

const columnas = { ...getTableColumns(establecimientos), localidadNombre: localidades.nombre };

export class ConsultasEstablecimientosDrizzle implements ConsultasEstablecimientos {
  async listar(): Promise<EstablecimientoDto[]> {
    const filas = await this.consulta().orderBy(asc(localidades.nombre));
    return filas.map(mapeadorDeEstablecimiento.aDto);
  }

  async obtener(establecimientoId: string): Promise<EstablecimientoDto> {
    const [fila] = await this.consulta().where(eq(establecimientos.id, establecimientoId));
    if (!fila) throw new RecursoNoEncontrado('El establecimiento');
    return mapeadorDeEstablecimiento.aDto(fila);
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(establecimientos)
      .innerJoin(localidades, eq(localidades.id, establecimientos.localidadId));
  }
}
