import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DestinoDto } from '../../aplicacion/dto/destino.dto.js';
import type { ConsultasDestinos } from '../../aplicacion/puertos/consultas-destinos.js';
import { mapeadorDeDestino } from './destino.mapeador.js';
import { destinos } from './destinos.tablas.js';

const columnas = { ...getTableColumns(destinos) };

export class ConsultasDestinosDrizzle implements ConsultasDestinos {
  async listar(): Promise<DestinoDto[]> {
    const filas = await this.consulta().orderBy(asc(destinos.nombre));
    return filas.map(mapeadorDeDestino.aDto);
  }

  async obtener(destinoId: string): Promise<DestinoDto> {
    const [fila] = await this.consulta().where(eq(destinos.id, destinoId));
    if (!fila) throw new RecursoNoEncontrado('El destino');
    return mapeadorDeDestino.aDto(fila);
  }

  private consulta() {
    return transaccionEnCurso().select(columnas).from(destinos);
  }
}
