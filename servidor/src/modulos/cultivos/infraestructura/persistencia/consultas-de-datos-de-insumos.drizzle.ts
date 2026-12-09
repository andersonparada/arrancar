import { asc, eq } from 'drizzle-orm';
import { exigirQueExista } from '../../../core/compartido/infraestructura/exigir-que-exista.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import type { DatosDeInsumoDto } from '../../aplicacion/dto/datos-de-insumo.dto.js';
import type { ConsultasDeDatosDeInsumos } from '../../aplicacion/puertos/datos-de-insumos.js';
import { datosDeInsumos } from './datos-de-insumos.tablas.js';

const columnas = {
  articuloId: datosDeInsumos.articuloId,
  articuloNombre: articulos.nombre,
  ingredienteActivo: datosDeInsumos.ingredienteActivo,
  registro: datosDeInsumos.registro,
  diasDeCarencia: datosDeInsumos.diasDeCarencia,
  diasDeReingreso: datosDeInsumos.diasDeReingreso,
  categoriaToxicologica: datosDeInsumos.categoriaToxicologica,
  dosisPorHectarea: datosDeInsumos.dosisPorHectarea,
};

export class ConsultasDeDatosDeInsumosDrizzle implements ConsultasDeDatosDeInsumos {
  listar(): Promise<DatosDeInsumoDto[]> {
    return this.consulta().orderBy(asc(articulos.nombre));
  }

  async obtener(articuloId: string): Promise<DatosDeInsumoDto | null> {
    const [fila] = await this.consulta().where(eq(datosDeInsumos.articuloId, articuloId));
    return fila ?? null;
  }

  exigirArticulo(articuloId: string): Promise<void> {
    return exigirQueExista(articulos, articuloId, 'El artículo');
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(datosDeInsumos)
      .innerJoin(articulos, eq(datosDeInsumos.articuloId, articulos.id));
  }
}
