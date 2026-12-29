import { clienteHttp, type ArchivoDescargado, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type Libro = 'diario' | 'mayor' | 'inventarios' | 'estados_financieros';
export type ModoDeImpresion = 'detallado' | 'resumido';

/** Lo que se pide al imprimir o sacar una copia: libro, ejercicio, meses (1 a 13) y modo. */
export interface SolicitudDeLibro {
  libro: Libro;
  ejercicio: number;
  desdeMes: number;
  hastaMes: number;
  modo: ModoDeImpresion;
}

/** Una impresión en definitivo: sus folios y, si se anuló, el motivo. */
export interface Impresion extends SolicitudDeLibro {
  id: string;
  nombreDelLibro: string;
  folioDesde: number;
  folioHasta: number;
  paginas: number;
  resolucionDeHabilitacion: string | null;
  tieneAnexo: boolean;
  anulada: boolean;
  anuladaEn: string | null;
  motivo: string | null;
  tieneConstancia: boolean;
  creadoEn: string;
  creadoPor: string | null;
}

export interface Habilitacion {
  resolucion: string;
  folioDesde: number;
  folioHasta: number;
}

/** Los folios de un libro: el siguiente que se usará, la habilitación vigente y cuántos quedan. */
export interface FoliosDelLibro {
  libro: Libro;
  nombreDelLibro: string;
  ultimoFolio: number;
  siguienteFolio: number;
  habilitacion: Habilitacion | null;
  /** Nulo si la empresa no registró la habilitación (entonces el servidor no la revisa). */
  foliosRestantes: number | null;
  aviso: string | null;
}

export interface ListaDeImpresiones {
  impresiones: Impresion[];
  folios: FoliosDelLibro[];
  avisos: string[];
}

export interface ResultadoDeImpresion {
  impresion: Impresion;
  aviso: string | null;
}

/** La habilitación vigente de un libro (`null` la quita) y, si hace falta, el último folio usado. */
export interface DatosDeHabilitacion {
  habilitacion: Habilitacion | null;
  ultimoFolio?: number;
}

const RAIZ = '/contabilidad/impresiones';

export class ApiImpresiones {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<ListaDeImpresiones>(RAIZ);
  }

  /** El PDF de una copia («sin validez de folio»): no guarda nada ni gasta folios. */
  copia(solicitud: SolicitudDeLibro): Promise<ArchivoDescargado> {
    return this.http.descargar(`${RAIZ}/copia`, { ...solicitud });
  }

  /** Imprime en definitivo: gasta folios y deja los meses definitivos. */
  imprimir(solicitud: SolicitudDeLibro & { confirmaDiarioAntesDelCierre?: boolean }) {
    return this.http.crear<ResultadoDeImpresion>(RAIZ, solicitud);
  }

  pdf(id: string) {
    return this.http.descargar(`${RAIZ}/${id}/pdf`);
  }

  anexo(id: string) {
    return this.http.descargar(`${RAIZ}/${id}/anexo`);
  }

  constancia(id: string) {
    return this.http.descargar(`${RAIZ}/${id}/constancia`);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Impresion>(`${RAIZ}/${id}/anular`, { motivo });
  }

  /** Registra, cambia o quita la habilitación de las hojas de un libro. */
  habilitar(libro: Libro, datos: DatosDeHabilitacion) {
    return this.http.reemplazar<FoliosDelLibro>(`/contabilidad/folios/${libro}`, datos);
  }
}

export const apiImpresiones = new ApiImpresiones(clienteHttp);
