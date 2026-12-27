import type { ClaseDeDescuento } from './descuentos.tipos';
import type { ConRespaldo } from './embargos-de-mas.tipos';
import type { AlcanceDeLoRetenido, AtrasosDelOficio, EntregaOrdenada, InicioSegunElOficio } from './embargos.tipos';

export interface AlimentosSegunElOficio {
  inicioSegunElOficio: InicioSegunElOficio | null;
  rigeDesde: string | null;
  alcanzaLoRetenido: AlcanceDeLoRetenido | null;
  traeAtrasos: AtrasosDelOficio | null;
  montoDeAtrasos: string | null;
  alimentosAtrasadosDesde: string | null;
  alcanzaIndemnizacion: boolean;
}

export interface CorreccionDeLaClase extends ConRespaldo {
  /** La aclaración del juzgado, que pide la segunda corrección. */
  resolucionId: string | null;
  /** Solo al pasar de embargo común a alimentos. */
  alimentos?: AlimentosSegunElOficio;
}

export interface CambioDeClase {
  de: string;
  a: string;
  autorizadoEl: string;
  pidio: string;
  autorizo: string | null;
}

/** Lo que en cada período habría tomado como pensión y no se retuvo. */
export interface FaltanteDeAlimentos {
  lineas: {
    lineaId: string;
    periodoDesde: string;
    periodoHasta: string;
    retenido: string;
    leTocaba: string;
    falto: string;
  }[];
  total: string;
}

export interface VistaDeLaClase {
  cambios: CambioDeClase[];
  faltante: FaltanteDeAlimentos;
}

/** Lo que ve quien va a autorizar un cambio de clase. */
export interface ClaseRevisada {
  deClase: ClaseDeDescuento;
  aClase: ClaseDeDescuento;
  retenido: string;
  entregado: string;
  devuelto: string;
  sinEntregar: string;
  expediente: string | null;
  oficioNumero: string | null;
  beneficiarioNombre: string | null;
  entregaOrdenada: EntregaOrdenada | null;
  receptorOrdenado: string | null;
  cuentaDeEntrega: string | null;
  cambiosAnteriores: CambioDeClase[];
  faltante: FaltanteDeAlimentos | null;
  huellaDeLoRevisado: string;
}
