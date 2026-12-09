import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ProductoSanitarioDto } from '../../aplicacion/dto/producto-sanitario.dto.js';
import type { ConsultasProductosSanitarios } from '../../aplicacion/puertos/consultas-productos-sanitarios.js';
import { mapeadorDeProductoSanitario } from './producto-sanitario.mapeador.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { productosSanitarios } from './productos-sanitarios.tablas.js';

const columnas = { ...getTableColumns(productosSanitarios), articuloNombre: articulos.nombre };

export class ConsultasProductosSanitariosDrizzle implements ConsultasProductosSanitarios {
  async listar(): Promise<ProductoSanitarioDto[]> {
    const filas = await this.consulta().orderBy(asc(productosSanitarios.nombre));
    return filas.map(mapeadorDeProductoSanitario.aDto);
  }

  async obtener(productoSanitarioId: string): Promise<ProductoSanitarioDto> {
    const [fila] = await this.consulta().where(eq(productosSanitarios.id, productoSanitarioId));
    if (!fila) throw new RecursoNoEncontrado('El producto sanitario');
    return mapeadorDeProductoSanitario.aDto(fila);
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(productosSanitarios)
      .leftJoin(articulos, eq(articulos.id, productosSanitarios.articuloId));
  }
}
