import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type MetodoDePesaje = 'bascula' | 'cinta' | 'estimado';

/** Un pesaje de un animal tal como lo manda el servidor. */
export interface Pesaje {
  id: string;
  animalId: string;
  arete: string | null;
  fecha: string;
  pesoKg: string;
  metodo: MetodoDePesaje;
  condicionCorporal: string | null;
  jornadaId: string | null;
  esAlDestete: boolean;
}

/** Un pesaje del historial, con lo que ganó por día desde el anterior (nula si hay poca distancia). */
export interface PesajeConGanancia extends Pesaje {
  gananciaDiariaKg: number | null;
}

export interface HistorialDePesos {
  pesajes: PesajeConGanancia[];
  gananciaRecienteKg: number | null;
}

/** Lo que se corrige de un pesaje; el animal y la jornada no cambian. */
export interface DatosDeEdicionDePesaje {
  fecha: string;
  pesoKg: string;
  metodo: MetodoDePesaje;
  condicionCorporal: string | null;
}

export interface DatosDePesaje extends DatosDeEdicionDePesaje {
  animalId: string;
  jornadaId: string | null;
  /** Identifica el intento: reenviarlo tras una caída de la señal no duplica el pesaje. */
  claveDeCaptura: string | null;
}

export interface PesajeRegistrado {
  pesaje: Pesaje;
  repetido: boolean;
}

export interface FiltrosDePesajes {
  animalId?: string;
  jornadaId?: string;
  desde?: string;
  hasta?: string;
}

const RUTA = '/ganaderia/pesajes';

export class ApiPesajes {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDePesajes = {}) {
    return this.http.obtener<Pesaje[]>(RUTA, { ...filtros });
  }

  historialDelAnimal(animalId: string) {
    return this.http.obtener<HistorialDePesos>(`/ganaderia/animales/${animalId}/pesos`);
  }

  registrar(datos: DatosDePesaje) {
    return this.http.crear<PesajeRegistrado>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosDeEdicionDePesaje) {
    return this.http.reemplazar<Pesaje>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiPesajes = new ApiPesajes(clienteHttp);
