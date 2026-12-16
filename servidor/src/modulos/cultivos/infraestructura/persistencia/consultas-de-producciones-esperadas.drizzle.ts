import { asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type { ProduccionEsperadaDto } from '../../aplicacion/dto/produccion-esperada.dto.js';
import type { ConsultasDeProduccionesEsperadas } from '../../aplicacion/puertos/producciones-esperadas.js';
import { produccionesEsperadas as producciones } from './producciones-esperadas.tablas.js';

export class ConsultasDeProduccionesEsperadasDrizzle implements ConsultasDeProduccionesEsperadas {
  async listar(cicloId: string): Promise<ProduccionEsperadaDto[]> {
    return transaccionEnCurso()
      .select({
        id: producciones.id,
        articuloId: producciones.articuloId,
        articuloNombre: articulos.nombre,
        unidadBaseNombre: unidades.nombre,
        cantidad: producciones.cantidad,
      })
      .from(producciones)
      .innerJoin(articulos, eq(producciones.articuloId, articulos.id))
      .innerJoin(unidades, eq(articulos.unidadBaseId, unidades.id))
      .where(eq(producciones.cicloId, cicloId))
      .orderBy(asc(articulos.nombre));
  }
}
