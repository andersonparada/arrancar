import type { CifrasDeLaCerda } from '../../dominio/cifras-de-la-cerda.js';
import type { DesteteDeCamadaDto } from './destete-de-camada.dto.js';
import type { Sexo } from '../../dominio/datos-del-animal.js';
import type { MetodoDeDiagnostico } from '../../dominio/diagnostico.js';
import type { EstadoReproductivo, ResultadoDeDiagnostico } from '../../dominio/estado-reproductivo.js';
import type { IndicadoresDeLaHembra } from '../../dominio/indicadores-reproductivos.js';
import type { MetodoDePesaje } from '../../dominio/pesaje.js';
import type { EstadoDeParto, TipoDeParto } from '../../dominio/parto.js';
import type { Lactancia } from '../../dominio/lactancia.js';
import type { TipoDeServicio } from '../../dominio/servicio.js';

/** Un servicio tal como lo ve la lista, con los aretes de la hembra y del toro. */
export interface ServicioDto {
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

/** Un diagnóstico de preñez tal como lo ve la lista. */
export interface DiagnosticoDto {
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

/** Un parto tal como lo ve la lista. */
export interface PartoDto {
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
  loteDeCriasId: string | null;
  estado: EstadoDeParto;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
}

/** Lo que se muestra de una cría nacida en un parto. */
export interface CriaDelPartoDto {
  id: string;
  arete: string | null;
  nombre: string | null;
  sexo: Sexo;
  categoria: string;
}

/** La hembra con todo lo reproductivo: sus eventos, su estado derivado y sus indicadores. */
export interface ReproduccionDeLaHembraDto {
  hembraId: string;
  estado: EstadoReproductivo;
  /** De la última preñez confirmada, mientras la hembra siga preñada. */
  fechaProbableDeParto: string | null;
  lactanciaVigente: Lactancia | null;
  servicios: ServicioDto[];
  diagnosticos: DiagnosticoDto[];
  partos: PartoDto[];
  lactancias: Lactancia[];
  indicadores: IndicadoresDeLaHembra;
  /** Solo en las cerdas: sus destetes de camada y sus cifras. */
  destetesDeCamada: DesteteDeCamadaDto[];
  cifrasDeCerda: CifrasDeLaCerda | null;
}

export interface FiltroDeEventosDeReproduccion {
  hembraId?: string;
  jornadaId?: string;
  desde?: string;
  hasta?: string;
}

export interface FiltroDePartos {
  madreId?: string;
  desde?: string;
  hasta?: string;
}

/** Lo que se recibe para registrar un servicio, ya validado en su forma. */
export interface SolicitudDeServicio {
  hembraId: string;
  fecha: string;
  tipo: TipoDeServicio;
  toroId: string | null;
  toroExterno: string | null;
  responsable: string | null;
  jornadaId: string | null;
  claveDeCaptura: string | null;
  /** En las cerdas confirma que un servicio a pocos días de otro es de otro celo. */
  otroCelo?: boolean;
}

/** Un aviso que no impide guardar el servicio. */
export interface AvisoDeServicio {
  codigo: 'cerda_lactando';
  mensaje: string;
}

/** Lo que devuelve registrar un servicio: el servicio y si era el reintento de uno ya guardado. */
export interface ServicioRegistradoDto {
  servicio: ServicioDto;
  avisos: AvisoDeServicio[];
  repetido: boolean;
}

/** Lo que se recibe para registrar un diagnóstico. */
export interface SolicitudDeDiagnostico {
  hembraId: string;
  fecha: string;
  metodo: MetodoDeDiagnostico;
  resultado: ResultadoDeDiagnostico;
  diasDeGestacion: number | null;
  servicioId: string | null;
  jornadaId: string | null;
  claveDeCaptura: string | null;
}

export interface DiagnosticoRegistradoDto {
  diagnostico: DiagnosticoDto;
  repetido: boolean;
}

/** Una cría viva del parto: se crea como animal con la especie y la ubicación de la madre. */
export interface CriaSolicitada {
  sexo: Sexo;
  arete: string | null;
  nombre: string | null;
  pesoAlNacerKg: string | null;
}

/** Lo que se recibe para registrar un parto: las crías vivas van una por una, las demás solo se cuentan. */
export interface SolicitudDeParto {
  madreId: string;
  fecha: string;
  tipo: TipoDeParto;
  criasMuertas: number;
  criasMomificadas: number;
  servicioId: string | null;
  claveDeCaptura: string | null;
  crias: CriaSolicitada[];
}

/** Un aviso que no impide guardar el parto. */
export interface AvisoDeParto {
  codigo: 'parto_muy_seguido';
  mensaje: string;
}

/** Lo que deja un parto: el parto, las crías creadas y lo que conviene avisar o proponer. */
export interface PartoRegistradoDto {
  parto: PartoDto;
  crias: CriaDelPartoDto[];
  lactanciaAbierta: boolean;
  /** La categoría que el dominio propone para la madre (la primera vez que pare, `vaca`); nunca se cambia en silencio. */
  categoriaPropuestaDeLaMadre: string | null;
  avisos: AvisoDeParto[];
  /** Verdadero si era el reintento de un parto ya guardado con esa clave de captura. */
  repetido: boolean;
}

export interface SolicitudDeAnulacionDeParto {
  motivo: string;
}

export interface SolicitudDeSecado {
  fecha: string;
}

export interface SolicitudDeDestete {
  fecha: string;
  pesoKg: string | null;
  metodoDelPeso: MetodoDePesaje;
}

/** Lo que se recibe para registrar la camada de una cerda: los vivos se cuentan y entran juntos a un lote. */
export interface SolicitudDeCamada {
  madreId: string;
  fecha: string;
  tipo: TipoDeParto;
  criasVivas: number;
  criasMuertas: number;
  criasMomificadas: number;
  pesoTotalKg: string | null;
  loteId: string | null;
  servicioId: string | null;
  claveDeCaptura: string | null;
}

export interface CamadaRegistradaDto {
  parto: PartoDto;
  categoriaPropuestaDeLaMadre: string | null;
  avisos: AvisoDeParto[];
  repetido: boolean;
}
