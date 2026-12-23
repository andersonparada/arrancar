import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  EstadoBuscadoDeRetencion,
  EstadoDeRegistro,
  ImpuestoRetenido,
  ResultadoConAvisos,
  RetencionRecibida,
} from './retenciones.api';

export interface ConstanciaRecibida {
  id: string;
  clienteId: string;
  impuesto: ImpuestoRetenido;
  numero: string;
  /** `AAAA-MM-DD`. */
  fecha: string;
  total: string;
  tieneArchivo: boolean;
  /** Es la propia factura especial: no lleva archivo y no se anula sola. */
  esElDocumento: boolean;
  estado: EstadoDeRegistro;
}

export interface ConstanciaConRetenciones extends ConstanciaRecibida {
  retenciones: RetencionRecibida[];
}

export interface FiltroDeConstancias {
  clienteId?: string;
  impuesto?: ImpuestoRetenido;
  estado?: EstadoBuscadoDeRetencion;
}

/** La constancia que se registra; sin `mesElegido`, el servidor aplica la regla de la empresa. */
export interface DatosDeConstancia {
  clienteId: string;
  impuesto: ImpuestoRetenido;
  numero: string;
  fecha: string;
  total: string;
  retencionIds: string[];
  mesElegido: 'factura' | 'constancia' | 'otro' | null;
  /** Solo con `otro`. */
  periodoDeAplicacion: string | null;
  motivoDelPeriodo: string | null;
}

const RUTA = '/libro-de-ventas/constancias';

/** Los papeles con que los clientes amparan lo que retuvieron. */
export class ApiConstancias {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtro: FiltroDeConstancias) {
    return this.http.obtener<ConstanciaRecibida[]>(RUTA, { ...filtro });
  }

  obtener(id: string) {
    return this.http.obtener<ConstanciaConRetenciones>(`${RUTA}/${id}`);
  }

  registrar(datos: DatosDeConstancia) {
    return this.http.crear<ResultadoConAvisos<ConstanciaConRetenciones>>(RUTA, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<ResultadoConAvisos<ConstanciaConRetenciones>>(`${RUTA}/${id}/anular`, { motivo });
  }

  /** Sube el PDF o la foto; si ya había uno, lo reemplaza. */
  subirArchivo(id: string, archivo: File) {
    return this.http.subir<ConstanciaRecibida>(`${RUTA}/${id}/archivo`, archivo);
  }

  /** Dónde se abre el archivo (PDF o foto) en otra pestaña; la sesión viaja en la cookie. */
  direccionDelArchivo(id: string): string {
    return `/api${RUTA}/${id}/archivo`;
  }
}

export const apiConstancias = new ApiConstancias(clienteHttp);
