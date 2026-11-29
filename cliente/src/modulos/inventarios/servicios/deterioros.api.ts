import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type ClaseDeDeterioro = 'deterioro' | 'reversion';
export type EstadoDeDeterioro = 'vigente' | 'anulado';

/** Un deterioro a valor neto realizable o su reversión. Sin `costos.ver` el dinero llega en `null`. */
export interface Deterioro {
  id: string;
  numero: number;
  fecha: string;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  clase: ClaseDeDeterioro;
  monto: string | null;
  /** `null` sin alcance a todas las bodegas. */
  cantidadEvaluada: string | null;
  valorNetoRealizableUnitario: string | null;
  motivo: string;
  estado: EstadoDeDeterioro;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  /** Solo en la respuesta de registrar y de anular: lo que queda estimado del artículo. */
  estimacionVigente?: string;
}

export interface FiltrosDeDeterioros {
  articuloId?: string;
  estado?: EstadoDeDeterioro;
  desde?: string;
  hasta?: string;
}

/** Sin monto, el servidor calcula el que corresponde y decide si es deterioro o reversión. */
export interface DatosDeDeterioro {
  articuloId: string;
  fecha: string;
  cantidadEvaluada: string;
  valorNetoRealizableUnitario: string;
  motivo: string;
}

const RUTA = '/inventarios/deterioros';

export class ApiDeterioros {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeDeterioros = {}) {
    return this.http.obtener<Deterioro[]>(RUTA, { ...filtros });
  }

  registrar(datos: DatosDeDeterioro) {
    return this.http.crear<Deterioro>(RUTA, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Deterioro>(`${RUTA}/${id}/anular`, { motivo });
  }
}

export const apiDeterioros = new ApiDeterioros(clienteHttp);
