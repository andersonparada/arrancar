import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { DatosDeInsumoDto } from '../aplicacion/dto/datos-de-insumo.dto.js';
import type { ConsultasDeDatosDeInsumos, RepositorioDatosDeInsumos } from '../aplicacion/puertos/datos-de-insumos.js';
import type { DatosDeInsumo } from '../dominio/datos-de-insumo.js';

/** Guarda los datos de insumos en memoria y responde tanto de repositorio como de consultas. */
export class DatosDeInsumosEnMemoria implements RepositorioDatosDeInsumos, ConsultasDeDatosDeInsumos {
  private readonly registros = new Map<string, DatosDeInsumo>();

  constructor(private readonly articulosExistentes: readonly string[]) {}

  async guardar(_empresaId: string, datos: DatosDeInsumo) {
    this.registros.set(datos.articuloId, datos);
  }

  async listar(): Promise<DatosDeInsumoDto[]> {
    return [...this.registros.values()].map((datos) => ({ ...datos, articuloNombre: `Artículo ${datos.articuloId}` }));
  }

  async obtener(articuloId: string) {
    const datos = this.registros.get(articuloId);
    return datos ? { ...datos, articuloNombre: `Artículo ${articuloId}` } : null;
  }

  async exigirArticulo(articuloId: string) {
    if (!this.articulosExistentes.includes(articuloId)) throw new RecursoNoEncontrado('El artículo');
  }
}
