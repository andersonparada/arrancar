import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { numeroDeCantidad } from '../aplicaciones/calculos-de-aplicacion';
import type { MetodoDeMedicion } from '../../servicios/cosechas.api';

/** Cómo se llama cada método de medición en pantalla. */
export const METODOS_DE_MEDICION: Record<MetodoDeMedicion, string> = {
  bascula: 'Báscula',
  volumen: 'Volumen (silo o troja)',
  conteo: 'Conteo',
  estimado: 'Estimado',
};

/** Lo escrito de la medición de un producto. */
export interface MedicionEscrita {
  metodoDeMedicion: MetodoDeMedicion;
  cantidad: string;
  volumenM3: string;
  densidadTM3: string;
  mermaNormalPct: string;
}

/** Lo que se ve mientras se escribe: lo medido, la merma normal y lo que entra a la bodega. */
export interface VistaDeMedicion {
  /** Lo medido antes de la merma; en toneladas si se midió por volumen. */
  medido: number;
  /** Lo que entra a la bodega: lo medido menos la merma normal. */
  entra: number;
  /** La merma normal escrita, en porcentaje (cero si está vacía). */
  mermaPct: number;
  /** `t` cuando se midió por volumen; sin unidad, la unidad base del artículo. */
  unidad: 't' | null;
}

/** Un porcentaje escrito (0 a 100); vacío es cero y lo inválido es `null`. */
export function porcentajeEscrito(texto: string): number | null {
  if (!texto.trim()) return 0;
  const valor = Number(sinMiles(texto.trim()));
  return Number.isFinite(valor) && valor >= 0 && valor <= 100 ? valor : null;
}

/** Las toneladas de un volumen en m³ y una densidad en t/m³; `null` si falta alguna o no es mayor que cero. */
export function toneladasDeVolumen(volumenM3: string, densidadTM3: string): number | null {
  const volumen = numeroDeCantidad(volumenM3);
  const densidad = numeroDeCantidad(densidadTM3);
  return volumen === null || densidad === null ? null : volumen * densidad;
}

function medidoDe(medicion: MedicionEscrita): number | null {
  return medicion.metodoDeMedicion === 'volumen'
    ? toneladasDeVolumen(medicion.volumenM3, medicion.densidadTM3)
    : numeroDeCantidad(medicion.cantidad);
}

/** Lo medido y lo que entra a la bodega; `null` si todavía falta algo para calcularlo. */
export function vistaDeMedicion(medicion: MedicionEscrita): VistaDeMedicion | null {
  const medido = medidoDe(medicion);
  const merma = porcentajeEscrito(medicion.mermaNormalPct);
  if (medido === null || merma === null) return null;
  return {
    medido,
    entra: medido * (1 - merma / 100),
    mermaPct: merma,
    unidad: medicion.metodoDeMedicion === 'volumen' ? 't' : null,
  };
}
