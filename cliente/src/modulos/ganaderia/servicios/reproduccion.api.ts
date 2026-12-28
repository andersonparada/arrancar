import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { FichaDeAnimal, Sexo } from './animales.api';
import type { CamadaPorDestetar, CifrasDeLaCerda, DesteteDeCamada } from './camadas.api';
import type { MetodoDePesaje } from './pesajes.api';

export type TipoDeServicio = 'monta_natural' | 'inseminacion' | 'transferencia';
export type MetodoDeDiagnostico = 'palpacion' | 'ecografia' | 'otro';
export type ResultadoDeDiagnostico = 'prenada' | 'vacia' | 'dudosa';
export type TipoDeParto = 'normal' | 'asistido' | 'cesarea' | 'aborto' | 'nacido_muerto';
export type EstadoReproductivo = 'vacia' | 'servida' | 'prenada' | 'parida' | 'seca';

export interface Servicio {
  id: string;
  hembraId: string;
  arete: string | null;
  fecha: string;
  tipo: TipoDeServicio;
  toroId: string | null;
  toroArete: string | null;
  toroExterno: string | null;
  responsable: string | null;
  jornadaId: string | null;
}

export interface Diagnostico {
  id: string;
  hembraId: string;
  arete: string | null;
  fecha: string;
  metodo: MetodoDeDiagnostico;
  resultado: ResultadoDeDiagnostico;
  diasDeGestacion: number | null;
  fechaProbableDeParto: string | null;
  servicioId: string | null;
  jornadaId: string | null;
}

export interface Parto {
  id: string;
  madreId: string;
  arete: string | null;
  fecha: string;
  tipo: TipoDeParto;
  criasVivas: number;
  criasMuertas: number;
  criasMomificadas: number;
  servicioId: string | null;
  /** El lote que recibió la camada (cerdas); nulo en los demás partos. */
  loteDeCriasId?: string | null;
  estado: 'vigente' | 'anulado';
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
}

export interface Lactancia {
  id: string;
  hembraId: string;
  partoId: string | null;
  desde: string;
  hasta: string | null;
  motivoDeCierre: 'secado' | 'baja' | 'otro' | null;
}

/** Lo que el servidor calcula de la historia de la hembra; cada dato es nulo si aún no se puede calcular. */
export interface IndicadoresDeLaHembra {
  diasAbiertos: number | null;
  intervaloEntrePartosDias: number | null;
  serviciosPorConcepcion: number | null;
  edadAlPrimerPartoMeses: number | null;
  duracionDeLaLactanciaDias: number | null;
}

export interface ReproduccionDeLaHembra {
  hembraId: string;
  estado: EstadoReproductivo;
  fechaProbableDeParto: string | null;
  lactanciaVigente: Lactancia | null;
  servicios: Servicio[];
  diagnosticos: Diagnostico[];
  partos: Parto[];
  lactancias: Lactancia[];
  indicadores: IndicadoresDeLaHembra;
  /** Solo en las cerdas. */
  destetesDeCamada?: DesteteDeCamada[];
  cifrasDeCerda?: CifrasDeLaCerda | null;
}

export interface DatosDeServicio {
  hembraId: string;
  fecha: string;
  tipo: TipoDeServicio;
  toroId: string | null;
  toroExterno: string | null;
  responsable: string | null;
  jornadaId: string | null;
  claveDeCaptura: string | null;
  /** En cerdas, confirma que un servicio a pocos días de otro es de otro celo. */
  otroCelo?: boolean;
}

export interface DatosDeDiagnostico {
  hembraId: string;
  fecha: string;
  metodo: MetodoDeDiagnostico;
  resultado: ResultadoDeDiagnostico;
  diasDeGestacion: number | null;
  servicioId: string | null;
  jornadaId: string | null;
  claveDeCaptura: string | null;
}

export interface CriaDelParto {
  sexo: Sexo;
  arete: string | null;
  nombre: string | null;
  pesoAlNacerKg: string | null;
}

export interface DatosDeParto {
  madreId: string;
  fecha: string;
  tipo: TipoDeParto;
  criasMuertas: number;
  criasMomificadas: number;
  servicioId: string | null;
  claveDeCaptura: string | null;
  crias: CriaDelParto[];
}

export interface PartoRegistrado {
  parto: Parto;
  crias: { id: string; arete: string | null; nombre: string | null; sexo: Sexo; categoria: string }[];
  lactanciaAbierta: boolean;
  /** La categoría que el servidor propone para la madre; nunca se cambia sin preguntar. */
  categoriaPropuestaDeLaMadre: string | null;
  avisos: { codigo: string; mensaje: string }[];
  repetido: boolean;
}

export interface ServicioRegistrado {
  servicio: Servicio;
  avisos?: { codigo: string; mensaje: string }[];
  repetido: boolean;
}

export interface DatosDeDestete {
  fecha: string;
  pesoKg: string | null;
  metodoDelPeso: MetodoDePesaje;
}

export interface HembraPendiente {
  animalId: string;
  arete: string | null;
  especie: string;
  fechaIndicada: string;
  /** Días desde `fechaIndicada` (negativo en los próximos partos: faltan). */
  diasDeAtraso: number;
  /** Solo en las crías por destetar. */
  nombre?: string | null;
  madreArete?: string | null;
}

export interface PendientesDeReproduccion {
  hoy: string;
  porPalpar: HembraPendiente[];
  porSecar: HembraPendiente[];
  proximosPartos: HembraPendiente[];
  /** Crías a las que ya toca el destete según los días de su especie (`fechaIndicada`: el día en que los cumplieron). */
  porDestetar: HembraPendiente[];
  /** Solo cerdas. */
  porRepetirCelo?: HembraPendiente[];
  camadasPorDestetar?: CamadaPorDestetar[];
  destetadasSinServir?: HembraPendiente[];
}

const SERVICIOS = '/ganaderia/servicios';
const DIAGNOSTICOS = '/ganaderia/diagnosticos';
const PARTOS = '/ganaderia/partos';
const ANIMALES = '/ganaderia/animales';

export class ApiReproduccion {
  constructor(private readonly http: ClienteHttp) {}

  deLaHembra(animalId: string) {
    return this.http.obtener<ReproduccionDeLaHembra>(`${ANIMALES}/${animalId}/reproduccion`);
  }

  pendientes() {
    return this.http.obtener<PendientesDeReproduccion>('/ganaderia/reproduccion/pendientes');
  }

  serviciosDeLaJornada(jornadaId: string) {
    return this.http.obtener<Servicio[]>(SERVICIOS, { jornadaId });
  }

  diagnosticosDeLaJornada(jornadaId: string) {
    return this.http.obtener<Diagnostico[]>(DIAGNOSTICOS, { jornadaId });
  }

  registrarServicio(datos: DatosDeServicio) {
    return this.http.crear<ServicioRegistrado>(SERVICIOS, datos);
  }

  registrarDiagnostico(datos: DatosDeDiagnostico) {
    return this.http.crear<{ diagnostico: Diagnostico; repetido: boolean }>(DIAGNOSTICOS, datos);
  }

  registrarParto(datos: DatosDeParto) {
    return this.http.crear<PartoRegistrado>(PARTOS, datos);
  }

  eliminarServicio(id: string) {
    return this.http.eliminar(`${SERVICIOS}/${id}`);
  }

  eliminarDiagnostico(id: string) {
    return this.http.eliminar(`${DIAGNOSTICOS}/${id}`);
  }

  anularParto(id: string, motivo: string) {
    return this.http.crear<Parto>(`${PARTOS}/${id}/anulacion`, { motivo });
  }

  secar(animalId: string, fecha: string) {
    return this.http.crear<Lactancia>(`${ANIMALES}/${animalId}/secado`, { fecha });
  }

  destetar(animalId: string, datos: DatosDeDestete) {
    return this.http.crear<FichaDeAnimal>(`${ANIMALES}/${animalId}/destete`, datos);
  }
}

export const apiReproduccion = new ApiReproduccion(clienteHttp);
