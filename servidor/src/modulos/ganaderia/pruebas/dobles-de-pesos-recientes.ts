import type { PesosPorId, PesosRecientes } from '../aplicacion/puertos/pesos-recientes.js';

/** Los pesos recientes que la prueba pone; sin nada puesto, nadie se ha pesado. */
export class PesosRecientesEnMemoria implements PesosRecientes {
  constructor(private readonly series: PesosPorId = {}) {}

  poner(id: string, puntos: PesosPorId[string]): void {
    this.series[id] = puntos;
  }

  async deLosAnimales(): Promise<PesosPorId> {
    return this.series;
  }

  async deLosLotes(): Promise<PesosPorId> {
    return this.series;
  }
}
