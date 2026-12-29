import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type MetodoDeDibujo = 'esquinas' | 'recorrido' | 'mixto' | 'archivo' | 'tabla';
/** Longitud y latitud, como en GeoJSON. */
export type Posicion = [number, number];

export interface EsquinaDeDibujo {
  nombre: string | null;
  precisionM: number;
  lecturas: number;
  corte: boolean;
}

/** Lo que se manda al guardar; el área y el margen los calcula el servidor. */
export interface NuevoDibujo {
  claveDeIdempotencia: string;
  metodo: MetodoDeDibujo;
  sistemaDeOrigen: 'wgs84' | 'gtm' | 'utm15' | 'utm16';
  hechoEl: string;
  realizadoPor: string | null;
  geometria: Posicion[][][];
  esquinas: EsquinaDeDibujo[] | null;
  precision: { tipicaM: number; peorM: number } | null;
  errorDeCierreM: number | null;
  /** Solo en los de archivo: cuál era, según lo indicó quien lo subió. */
  formatoDeArchivo?: 'kml';
  nombreDeArchivo?: string;
  huellaDeArchivo?: string;
}

/** Un terreno leído, todavía sin guardar: con sus medidas o con lo que tiene de malo. */
export interface FiguraLeida {
  nombre: string | null;
  seCerro: boolean;
  problema: string | null;
  geometria: Posicion[][][] | null;
  areaCalculadaM2: string | null;
  perimetroM: string | null;
  vertices: number;
  /** Del punto de la parcela al centro del terreno; nulo si la parcela no tiene punto. */
  distanciaM: number | null;
}

export interface KmlLeido {
  nombreDeArchivo: string;
  huellaDeArchivo: string;
  figuras: FiguraLeida[];
}

export type SistemaPlano = 'gtm' | 'utm15' | 'utm16';

/** Cómo quedaría una tabla de coordenadas leída con un sistema. */
export interface LecturaDeSistema {
  sistema: SistemaPlano;
  figura: FiguraLeida;
  fueraDelPais: boolean;
  parecenInvertidas: boolean;
}

export interface Dibujo {
  id: string;
  parcelaId: string;
  metodo: MetodoDeDibujo;
  sistemaDeOrigen: NuevoDibujo['sistemaDeOrigen'];
  hechoEl: string;
  realizadoPor: string | null;
  nombreDeArchivo: string | null;
  /** Con pocos vértices; la lista no trae la figura completa ni las esquinas. */
  geometriaDelPlano: { type: 'MultiPolygon'; coordinates: Posicion[][][] };
  vertices: number;
  areaCalculadaM2: string;
  perimetroM: string;
  margenM2: string | null;
  enElPlano: boolean;
  estado: 'vigente' | 'anulado';
  motivoDeAnulacion: string | null;
  avisos: string[];
}

export interface DibujosDeParcela {
  tituloM2: string | null;
  dibujos: Dibujo[];
}

export class ApiDibujos {
  constructor(private readonly http: ClienteHttp) {}

  listar(parcelaId: string) {
    return this.http.obtener<DibujosDeParcela>(`/parcelas/parcelas/${parcelaId}/dibujos`);
  }

  /** Repetir el envío con la misma clave no duplica. */
  registrar(parcelaId: string, dibujo: NuevoDibujo) {
    return this.http.crear<DibujosDeParcela>(`/parcelas/parcelas/${parcelaId}/dibujos`, dibujo);
  }

  /** Muestra lo que trae el archivo; no guarda nada. */
  leerKml(parcelaId: string, archivo: File) {
    return this.http.subir<KmlLeido>(`/parcelas/parcelas/${parcelaId}/dibujos/leer`, archivo);
  }

  /** Las tres lecturas de una tabla de coordenadas; no guarda nada. */
  convertirTabla(parcelaId: string, filas: { x: number; y: number }[]) {
    return this.http.crear<{ lecturas: LecturaDeSistema[] }>(`/parcelas/parcelas/${parcelaId}/dibujos/convertir`, {
      filas,
    });
  }

  mostrarEnElPlano(dibujoId: string) {
    return this.http.crear<DibujosDeParcela>(`/parcelas/dibujos/${dibujoId}/en-el-plano`, {});
  }

  anular(dibujoId: string, motivo: string) {
    return this.http.crear<DibujosDeParcela>(`/parcelas/dibujos/${dibujoId}/anular`, { motivo });
  }

  /** ¿Responde el servidor? En una red local `navigator.onLine` no sirve. */
  async hayServidor(): Promise<boolean> {
    try {
      await this.http.obtener('/salud');
      return true;
    } catch {
      return false;
    }
  }
}

export const apiDibujos = new ApiDibujos(clienteHttp);

export interface ParcelaDelPlano {
  parcelaId: string;
  madreId: string | null;
  nivel: number;
  codigo: string;
  nombre: string;
  tipoNombre: string;
  usoVigente: string | null;
  caminada: boolean;
  areaCalculadaM2: string;
  margenM2: string | null;
  geometria: Dibujo['geometriaDelPlano'];
}

export interface PlanoDeLocalidad {
  parcelas: ParcelaDelPlano[];
  sinDibujo: { parcelaId: string; codigo: string; nombre: string }[];
  avisos: { parcelaId: string; mensaje: string }[];
  /** El plano es tan grande o enredado que no se compararon todas las figuras. */
  revisionIncompleta: boolean;
}

export class ApiPlano {
  constructor(private readonly http: ClienteHttp) {}

  obtener(localidadId: string) {
    return this.http.obtener<PlanoDeLocalidad>('/parcelas/plano', { localidadId });
  }
}

export const apiPlano = new ApiPlano(clienteHttp);
