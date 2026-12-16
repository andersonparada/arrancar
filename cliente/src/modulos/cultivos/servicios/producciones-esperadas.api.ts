import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Lo que el ciclo espera cosechar de un coproducto, en la unidad base de su artículo. */
export interface ProduccionEsperada {
  id: string;
  articuloId: string;
  articuloNombre: string;
  unidadBaseNombre: string;
  cantidad: string;
}

/** Una producción esperada al guardar la lista completa. */
export interface DatosDeProduccionEsperada {
  articuloId: string;
  cantidad: string;
}

const rutaDe = (cicloId: string) => `/cultivos/ciclos/${cicloId}/producciones-esperadas`;

export class ApiProduccionesEsperadas {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel la producción esperada de un ciclo. */
  intercambioDe(cicloId: string) {
    return intercambioDe(this.http, rutaDe(cicloId));
  }

  listar(cicloId: string) {
    return this.http.obtener<ProduccionEsperada[]>(rutaDe(cicloId));
  }

  /** Reemplaza la lista completa del ciclo. */
  guardar(cicloId: string, producciones: DatosDeProduccionEsperada[]) {
    return this.http.reemplazar<ProduccionEsperada[]>(rutaDe(cicloId), { producciones });
  }
}

export const apiProduccionesEsperadas = new ApiProduccionesEsperadas(clienteHttp);
