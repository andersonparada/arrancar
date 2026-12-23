import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  DatosDeJornada,
  DatosDeReparto,
  DatosParaLasAltas,
  FiltroDeJornadas,
  Jornada,
  ListaDeJornadas,
  OpcionesDeJornada,
  PersonaFueraDeLaFecha,
  PersonaSugerida,
  RespuestaDeJornada,
} from './jornadas.tipos';
import type { PersonaDeAltaRapida } from './trabajadores.api';

export type * from './jornadas.tipos';

const RUTA = '/planilla/jornadas-de-cuadrilla';

/** Las jornadas de las cuadrillas: anotar, corregir, anular y repartir. */
export class ApiJornadas {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtro: FiltroDeJornadas = {}) {
    return this.http.obtener<ListaDeJornadas>(RUTA, { ...filtro });
  }

  obtener(id: string) {
    return this.http.obtener<Jornada>(`${RUTA}/${id}`);
  }

  opciones() {
    return this.http.obtener<OpcionesDeJornada>(`${RUTA}/opciones`);
  }

  registrar(datos: DatosDeJornada & { cuadrillaId: string; claveDeIdempotencia: string }) {
    return this.http.crear<RespuestaDeJornada>(RUTA, datos);
  }

  corregir(id: string, datos: DatosDeJornada & { motivo: string }) {
    return this.http.crear<RespuestaDeJornada>(`${RUTA}/${id}/corregir`, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<unknown>(`${RUTA}/${id}/anular`, { motivo });
  }

  repartir(id: string, datos: DatosDeReparto) {
    return this.http.reemplazar<RespuestaDeJornada>(`${RUTA}/${id}/reparto`, datos);
  }

  sugeridas(id: string, buscar?: string) {
    return this.http.obtener<PersonaSugerida[]>(`${RUTA}/${id}/personas-sugeridas`, { buscar });
  }

  datosParaAltas(id: string) {
    return this.http.obtener<DatosParaLasAltas>(`${RUTA}/${id}/datos-para-altas`);
  }

  personasFuera(id: string, buscar: string) {
    return this.http.obtener<PersonaFueraDeLaFecha[]>(`${RUTA}/${id}/personas-fuera`, { buscar });
  }

  posiblesDuplicados(id: string, personas: PersonaDeAltaRapida[]) {
    return this.http.crear<{ posibles: boolean[] }>(`${RUTA}/${id}/posibles-duplicados`, { personas });
  }
}

export const apiJornadas = new ApiJornadas(clienteHttp);
