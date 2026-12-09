import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RazaDto } from '../../aplicacion/dto/raza.dto.js';
import type { ConsultasRazas } from '../../aplicacion/puertos/consultas-razas.js';
import { mapeadorDeRaza } from './raza.mapeador.js';
import { razas } from './razas.tablas.js';

const columnas = { ...getTableColumns(razas) };

export class ConsultasRazasDrizzle implements ConsultasRazas {
  async listar(): Promise<RazaDto[]> {
    const filas = await this.consulta().orderBy(asc(razas.nombre));
    return filas.map(mapeadorDeRaza.aDto);
  }

  async obtener(razaId: string): Promise<RazaDto> {
    const [fila] = await this.consulta().where(eq(razas.id, razaId));
    if (!fila) throw new RecursoNoEncontrado('La raza');
    return mapeadorDeRaza.aDto(fila);
  }

  private consulta() {
    return transaccionEnCurso().select(columnas).from(razas);
  }
}
