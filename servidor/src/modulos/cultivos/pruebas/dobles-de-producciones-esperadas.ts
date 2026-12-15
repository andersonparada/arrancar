import type { ProduccionEsperadaDto } from '../aplicacion/dto/produccion-esperada.dto.js';
import type {
  ConsultasDeProduccionesEsperadas,
  RepositorioDeProduccionesEsperadas,
} from '../aplicacion/puertos/producciones-esperadas.js';
import type { DatosDeProduccionEsperada } from '../dominio/produccion-esperada.js';

/** Producciones esperadas en memoria: responden de repositorio y de consultas. */
export class ProduccionesEsperadasEnMemoria
  implements RepositorioDeProduccionesEsperadas, ConsultasDeProduccionesEsperadas
{
  private producciones: DatosDeProduccionEsperada[] = [];

  async reemplazar(_ciclo: unknown, producciones: readonly DatosDeProduccionEsperada[]): Promise<void> {
    this.producciones = [...producciones];
  }

  async listar(): Promise<ProduccionEsperadaDto[]> {
    return this.producciones.map((produccion, indice) => ({
      ...produccion,
      cantidad: Number(produccion.cantidad).toFixed(4),
      id: String(indice),
      articuloNombre: `Artículo ${produccion.articuloId}`,
    }));
  }
}
