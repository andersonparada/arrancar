import type { AvisoDelPlano } from '../../dominio/dibujo/avisos-del-plano.js';
import type { MultiPoligono } from '../../dominio/dibujo/geometria.js';
import type { UsoDeParcela } from '../../dominio/uso.js';

export interface ParcelaDelPlano {
  parcelaId: string;
  madreId: string | null;
  nivel: number;
  codigo: string;
  nombre: string;
  tipoNombre: string;
  usoVigente: UsoDeParcela | null;
  /** Se caminó con el teléfono (línea punteada) o viene de un plano (continua). */
  caminada: boolean;
  areaCalculadaM2: string;
  margenM2: string | null;
  /** Simplificada a 1 m y con tope de vértices; no sirve para medir. */
  geometria: MultiPoligono;
}

export interface PlanoDeLocalidadDto {
  parcelas: ParcelaDelPlano[];
  sinDibujo: { parcelaId: string; codigo: string; nombre: string }[];
  avisos: AvisoDelPlano[];
  /** El plano es tan grande o enredado que no se compararon todas las figuras. */
  revisionIncompleta: boolean;
}
