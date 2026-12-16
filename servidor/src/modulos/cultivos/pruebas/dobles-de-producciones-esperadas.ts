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
      unidadBaseNombre: 'quintal',
    }));
  }
}

/** Producciones esperadas en memoria, separadas por ciclo (las divisiones reparten entre dos ciclos). */
export class ProduccionesEsperadasPorCiclo
  implements RepositorioDeProduccionesEsperadas, ConsultasDeProduccionesEsperadas
{
  readonly porCiclo = new Map<string, DatosDeProduccionEsperada[]>();

  async reemplazar(ciclo: { id: string }, producciones: readonly DatosDeProduccionEsperada[]): Promise<void> {
    this.porCiclo.set(ciclo.id, [...producciones]);
  }

  async listar(cicloId: string): Promise<ProduccionEsperadaDto[]> {
    return (this.porCiclo.get(cicloId) ?? []).map((produccion, indice) => ({
      ...produccion,
      id: String(indice),
      articuloNombre: `Artículo ${produccion.articuloId}`,
      unidadBaseNombre: 'quintal',
    }));
  }
}
