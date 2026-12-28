import type { AlcanceDeConteo, EstadoDeConteo } from '../../dominio/conteo.js';
import type { Propiedad } from '../../dominio/datos-del-animal.js';
import type { ClaseDeDiferencia } from '../../dominio/diferencias-de-conteo.js';
import type { Especie } from '../../dominio/especies.js';

/** Un conteo tal como lo ve la lista. */
export interface ConteoDto {
  id: string;
  localidadId: string;
  localidadNombre: string;
  fecha: string;
  alcance: AlcanceDeConteo;
  responsable: string;
  jornadaId: string | null;
  estado: EstadoDeConteo;
  cerradoEn: string | null;
  observaciones: string | null;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
}

/** Una línea del conteo; con el conteo cerrado trae la foto del sistema y la diferencia. */
export interface LineaDeConteoDto {
  /** El lote por cabezas de la línea; nulos en lo que se cuenta por animal. */
  loteId: string | null;
  loteCodigo: string | null;
  parcelaId: string | null;
  parcelaNombre: string | null;
  especie: Especie;
  categoria: string;
  propiedad: Propiedad;
  cabezasContadas: number;
  cabezasEnSistema: number | null;
  /** Contadas menos las del sistema (negativa: faltan; positiva: sobran); nula mientras el conteo está abierto. */
  diferencia: number | null;
  clase: ClaseDeDiferencia | null;
  /** En los lotes de un conteo cerrado, lo de la diferencia que aún no se ha anotado. */
  porAnotar?: number;
}

export interface FichaDeConteoDto extends ConteoDto {
  lineas: LineaDeConteoDto[];
  /** Cuántos animales se vieron por arete en la Manga. */
  animalesContados: number;
  totalContadas: number;
  /** Suma de la foto del sistema; nula mientras el conteo está abierto. */
  totalEnSistema: number | null;
}

/** Un animal que el sistema tenía en la finca ese día y no se vio en el conteo por arete. */
export interface FaltanteDelConteoDto {
  animalId: string;
  arete: string | null;
  diio: string | null;
  nombre: string | null;
  especie: Especie;
  categoria: string;
  propiedad: Propiedad;
  parcelaId: string | null;
}

/** Un corte del hato de la finca ese día (sin cabezas: el conteo abierto no enseña cuántas hay). */
export interface CorteDelSistemaDto {
  parcelaId: string | null;
  especie: Especie;
  categoria: string;
  propiedad: Propiedad;
}

/** Los animales que ya se vieron en la Manga, con su categoría y potrero de la fecha del conteo, y dónde hay hato. */
export interface AnimalesVistosDelConteoDto {
  vistos: FaltanteDelConteoDto[];
  /** Los cortes del hato de la finca ese día: sirven para no dejar fuera un potrero que no se vio. */
  cortesDelSistema: CorteDelSistemaDto[];
}

/** Lo que se recibe para abrir un conteo, ya validado en su forma. */
export interface SolicitudDeConteo {
  localidadId: string;
  fecha: string;
  /** Sin él, el de la configuración de la empresa. */
  alcance?: AlcanceDeConteo | undefined;
  responsable: string;
  jornadaId: string | null;
  observaciones: string | null;
}

export interface SolicitudDeLineaDeConteo {
  loteId?: string | null | undefined;
  parcelaId: string | null;
  especie: Especie;
  categoria: string;
  propiedad: Propiedad;
  cabezasContadas: number;
}

export interface SolicitudDeLineasDeConteo {
  /** Cambia cómo se cuenta; sin él, sigue el del conteo. */
  alcance?: AlcanceDeConteo | undefined;
  lineas: SolicitudDeLineaDeConteo[];
}

export interface SolicitudDeAnimalesContados {
  animalIds: string[];
}

export interface SolicitudDeAnulacionDeConteo {
  motivo: string;
}

/** El faltante confirmado: el animal que no apareció y cómo se dio de baja. */
export interface SolicitudDeFaltanteDeAnimal {
  animalId: string;
  tipo: 'extravio' | 'robo';
  detalleDeCausa: string | null;
  observaciones: string | null;
}

/** Las cabezas de un lote que faltaron en el conteo. */
export type SolicitudDeFaltanteDeLote = Omit<SolicitudDeFaltanteDeAnimal, 'animalId'> & {
  loteId: string;
  categoria: string;
  cabezas: number;
  claveDeCaptura: string;
};

export type SolicitudDeFaltante = SolicitudDeFaltanteDeAnimal | SolicitudDeFaltanteDeLote;

/** Las cabezas de un lote que el conteo encontró de más. */
export interface SolicitudDeSobrante {
  loteId: string;
  categoria: string;
  cabezas: number;
  detalle: string | null;
  claveDeCaptura: string;
}

export interface FiltroDeConteos {
  localidadId?: string;
  estado?: EstadoDeConteo;
  desde?: string;
  hasta?: string;
}
