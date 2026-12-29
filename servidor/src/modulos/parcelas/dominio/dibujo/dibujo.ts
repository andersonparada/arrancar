/** El dibujo de una parcela: la forma caminada o subida. Guardarlo no cambia ninguna superficie. */
import { Entidad } from '../../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { textoObligatorio, textoOpcional } from '../reglas-de-parcela.js';
import { DibujoYaAnulado } from './errores-de-dibujo.js';
import { medirDibujo, type EsquinaDibujada } from './forma-de-dibujo.js';
import type { MultiPoligono } from './geometria.js';
import type { Posicion } from './proyeccion.js';
import { textoPlano } from './texto-plano.js';

export type DibujoId = Identificador<'Dibujo'>;

/** Contando los anulados: la lista de una parcela los trae todos de una vez. */
export const DIBUJOS_POR_PARCELA = 50;

export const METODOS_DE_DIBUJO = ['esquinas', 'recorrido', 'mixto', 'archivo', 'tabla'] as const;
export type MetodoDeDibujo = (typeof METODOS_DE_DIBUJO)[number];
export const FORMATOS_DE_ARCHIVO = ['kml', 'kmz', 'gpx', 'dxf'] as const;
export type FormatoDeArchivo = (typeof FORMATOS_DE_ARCHIVO)[number];
export const SISTEMAS_DE_ORIGEN = ['wgs84', 'gtm', 'utm15', 'utm16'] as const;
export type SistemaDeOrigen = (typeof SISTEMAS_DE_ORIGEN)[number];

const METODOS_CAMINADOS: readonly MetodoDeDibujo[] = ['esquinas', 'recorrido', 'mixto'];
export const seCamino = (metodo: MetodoDeDibujo): boolean => METODOS_CAMINADOS.includes(metodo);

/** Lo que llega del teléfono (o de un archivo ya leído). Las medidas siempre las calcula el servidor. */
export interface DatosDeDibujo {
  metodo: MetodoDeDibujo;
  formatoDeArchivo: FormatoDeArchivo | null;
  sistemaDeOrigen: SistemaDeOrigen;
  hechoEl: string;
  realizadoPor: string | null;
  geometria: Posicion[][][];
  esquinas: EsquinaDibujada[] | null;
  /** Solo en recorridos, que no llevan esquinas. */
  precision: { tipicaM: number; peorM: number } | null;
  errorDeCierreM: number | null;
  nombreDeArchivo: string | null;
  huellaDeArchivo: string | null;
}

export interface EsquinaGuardada extends EsquinaDibujada {
  orden: number;
}

export interface PropiedadesDeDibujo {
  id: DibujoId;
  empresaId: Identificador<'Empresa'>;
  parcelaId: string;
  localidadId: string;
  metodo: MetodoDeDibujo;
  formatoDeArchivo: FormatoDeArchivo | null;
  sistemaDeOrigen: SistemaDeOrigen;
  hechoEl: string;
  realizadoPor: string | null;
  geometria: MultiPoligono;
  /** Con pocos vértices, para el plano de la finca; la calcula el servidor al registrar. */
  geometriaDelPlano: MultiPoligono;
  esquinas: EsquinaGuardada[] | null;
  vertices: number;
  areaCalculadaM2: string;
  perimetroM: string;
  margenM2: string | null;
  precisionTipicaM: string | null;
  precisionPeorM: string | null;
  errorDeCierreM: string | null;
  nombreDeArchivo: string | null;
  huellaDeArchivo: string | null;
  enElPlano: boolean;
  claveDeIdempotencia: string;
  hashDelContenido: string;
  estado: 'vigente' | 'anulado';
  anuladoEn: Date | null;
  anuladoPor: string | null;
  motivoDeAnulacion: string | null;
}

/** De qué empresa y parcela es el dibujo y con qué envío llegó. */
export interface ContextoDeDibujo {
  empresaId: Identificador<'Empresa'>;
  parcelaId: string;
  localidadId: string;
  claveDeIdempotencia: string;
  hashDelContenido: string;
  /** El primer dibujo vigente de la parcela queda en el plano. */
  enElPlano: boolean;
}

export class Dibujo extends Entidad<DibujoId> {
  private constructor(private propiedades: PropiedadesDeDibujo) {
    super(propiedades.id);
  }

  /** @throws DibujoInvalido, DibujoFueraDeGuatemala o DibujoConLadosCruzados si la forma no sirve. */
  static registrar(contexto: ContextoDeDibujo, datos: DatosDeDibujo): Dibujo {
    return new Dibujo({
      ...contexto,
      ...medirDibujo(datos),
      id: Identificador.nuevo(),
      metodo: datos.metodo,
      formatoDeArchivo: datos.formatoDeArchivo,
      sistemaDeOrigen: datos.sistemaDeOrigen,
      hechoEl: datos.hechoEl,
      realizadoPor: textoOpcional(datos.realizadoPor, 'Quién lo midió', 120),
      nombreDeArchivo: textoPlano(datos.nombreDeArchivo, 150),
      huellaDeArchivo: datos.huellaDeArchivo,
      estado: 'vigente',
      anuladoEn: null,
      anuladoPor: null,
      motivoDeAnulacion: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeDibujo): Dibujo {
    return new Dibujo(propiedades);
  }

  /** @throws DibujoYaAnulado: un anulado no puede representar a la parcela. */
  ponerEnElPlano(): void {
    if (this.propiedades.estado === 'anulado') throw new DibujoYaAnulado();
    this.propiedades = { ...this.propiedades, enElPlano: true };
  }

  /** @throws DibujoYaAnulado */
  anular(anulacion: { motivo: string; usuarioId: string; cuando: Date }): void {
    if (this.propiedades.estado === 'anulado') throw new DibujoYaAnulado();
    this.propiedades = {
      ...this.propiedades,
      estado: 'anulado',
      enElPlano: false,
      anuladoEn: anulacion.cuando,
      anuladoPor: anulacion.usuarioId,
      motivoDeAnulacion: textoObligatorio(anulacion.motivo, 'Motivo', 300),
    };
  }

  instantanea(): Readonly<PropiedadesDeDibujo> {
    return { ...this.propiedades };
  }
}
