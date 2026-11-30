import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AutorizacionDelLibroDto } from '../../aplicacion/dto/autorizacion-del-libro.dto.js';
import type { ConsultasAutorizacionesDelLibro } from '../../aplicacion/puertos/consultas-autorizaciones-del-libro.js';
import { mapeadorDeAutorizacionDelLibro } from './autorizacion-del-libro.mapeador.js';
import { autorizacionesDelLibro } from './autorizaciones-del-libro.tablas.js';

const columnas = { ...getTableColumns(autorizacionesDelLibro) };

export class ConsultasAutorizacionesDelLibroDrizzle implements ConsultasAutorizacionesDelLibro {
  async listar(): Promise<AutorizacionDelLibroDto[]> {
    const filas = await this.consulta().orderBy(asc(autorizacionesDelLibro.numeroDeAutorizacion));
    return filas.map(mapeadorDeAutorizacionDelLibro.aDto);
  }

  async obtener(autorizacionDelLibroId: string): Promise<AutorizacionDelLibroDto> {
    const [fila] = await this.consulta().where(eq(autorizacionesDelLibro.id, autorizacionDelLibroId));
    if (!fila) throw new RecursoNoEncontrado('La autorización del libro');
    return mapeadorDeAutorizacionDelLibro.aDto(fila);
  }

  private consulta() {
    return transaccionEnCurso().select(columnas).from(autorizacionesDelLibro);
  }
}
