import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { TipoDeInventario } from './articulos.api';

/** Un aviso no impide cerrar; lo que bloquea hay que resolverlo antes. */
export type NivelDeHallazgo = 'aviso' | 'bloquea';

export interface Hallazgo {
  nivel: NivelDeHallazgo;
  codigo: string;
  mensaje: string;
  cantidad: number;
  /** Referencias de lo afectado (por ejemplo «Recepción 3»); hasta diez. */
  detalle: string[];
  /** El módulo que lo dijo, si no fue Inventarios. */
  modulo?: string;
  /** La pantalla donde se resuelve, si el módulo que lo dijo la conoce. */
  enlace?: { texto: string; ruta: string };
}

export interface ValorPorTipo {
  tipoDeInventario: TipoDeInventario;
  valor: string;
}

/** Sin `costos.ver`, `valorTotal` va en `null` y `porTipo` vacío. */
export interface TotalesDelCierre {
  valorTotal: string | null;
  articulosConExistencia: number;
  porTipo: ValorPorTipo[];
}

/** Lo que se ve antes de cerrar un mes, con la huella para que el servidor avise si algo cambió entre revisar y cerrar. */
export interface RevisionDelCierre {
  periodo: string;
  hallazgos: Hallazgo[];
  puedeCerrar: boolean;
  totales: TotalesDelCierre;
  metodo: string | null;
  regimenIsr: string | null;
  huella: string;
}

export interface Cierre {
  periodo: string;
  estado: 'cerrado' | 'reabierto';
  cerradoEn: string;
  cerradoPor: string;
  /** Nulo si no se pudo resolver el nombre del usuario. */
  cerradoPorNombre: string | null;
  reabiertoEn: string | null;
  reabiertoPor: string | null;
  reabiertoPorNombre: string | null;
  motivoDeReapertura: string | null;
  metodo: string;
  regimenIsr: string | null;
  /** Nulo sin `costos.ver`. */
  valorTotal: string | null;
  /** Nulo para quien no ve todas las bodegas: es una cifra de toda la empresa. */
  articulosConExistencia: number | null;
}

/** Los meses cerrados y cuál es el siguiente por cerrar (`null` si todavía no hay de dónde empezar). */
export interface EstadoDeCierres {
  siguienteMes: string | null;
  cierres: Cierre[];
}

/** Un renglón de las existencias de un mes cerrado; sin `costos.ver`, costo y valor van en `null`. */
export interface ExistenciaAlCierre {
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  bodegaId: string;
  bodegaNombre: string;
  tipoDeInventario: TipoDeInventario;
  enTransitoInterno: boolean;
  cantidad: string;
  costoUnitario: string | null;
  valor: string | null;
}

const RUTA = '/inventarios/cierres';

export class ApiCierres {
  constructor(private readonly http: ClienteHttp) {}

  estado() {
    return this.http.obtener<EstadoDeCierres>(RUTA);
  }

  revisar(periodo: string) {
    return this.http.obtener<RevisionDelCierre>(`${RUTA}/${periodo}/revision`);
  }

  cerrar(periodo: string, huella: string) {
    return this.http.crear<Cierre>(`${RUTA}/${periodo}/cerrar`, { huella });
  }

  reabrir(periodo: string, motivo: string) {
    return this.http.crear<Cierre>(`${RUTA}/${periodo}/reabrir`, { motivo });
  }

  existencias(periodo: string) {
    return this.http.obtener<ExistenciaAlCierre[]>(`${RUTA}/${periodo}/existencias`);
  }
}

export const apiCierres = new ApiCierres(clienteHttp);
