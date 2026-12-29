import type {
  DatosDeDibujo,
  EsquinaGuardada,
  FormatoDeArchivo,
  MetodoDeDibujo,
  SistemaDeOrigen,
} from '../../dominio/dibujo/dibujo.js';
import type { MultiPoligono } from '../../dominio/dibujo/geometria.js';

/** Las áreas y distancias viajan como texto, como las demás superficies. */
export interface DibujoDto {
  id: string;
  parcelaId: string;
  metodo: MetodoDeDibujo;
  formatoDeArchivo: FormatoDeArchivo | null;
  sistemaDeOrigen: SistemaDeOrigen;
  hechoEl: string;
  realizadoPor: string | null;
  geometria: MultiPoligono;
  esquinas: EsquinaGuardada[] | null;
  vertices: number;
  areaCalculadaM2: string;
  perimetroM: string;
  margenM2: string | null;
  precisionTipicaM: string | null;
  precisionPeorM: string | null;
  errorDeCierreM: string | null;
  nombreDeArchivo: string | null;
  enElPlano: boolean;
  estado: 'vigente' | 'anulado';
  motivoDeAnulacion: string | null;
  avisos: string[];
}

/** El de las listas: sin la figura completa ni las esquinas, solo la forma simplificada del plano. */
export type DibujoResumenDto = Omit<DibujoDto, 'geometria' | 'esquinas'> & { geometriaDelPlano: MultiPoligono };

export interface SolicitudDeDibujo extends DatosDeDibujo {
  claveDeIdempotencia: string;
}

/** Los dibujos de una parcela junto con la superficie del título, para compararlas. */
export interface DibujosDeParcelaDto {
  /** Lo que dicen los inmuebles registrales que abarca la parcela, en m²; nulo si no se sabe. */
  tituloM2: string | null;
  dibujos: DibujoResumenDto[];
}
