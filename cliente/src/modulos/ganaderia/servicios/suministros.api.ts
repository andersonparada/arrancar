import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type EstadoDeSuministro = 'vigente' | 'anulado';

/** Un suministro de alimento a un lote, tal como lo manda el servidor. */
export interface Suministro {
  id: string;
  loteId: string;
  loteCodigo: string;
  fecha: string;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  bodegaId: string;
  cantidad: string;
  kilos: string | null;
  observaciones: string | null;
  documentoDeInventarioId: string;
  estado: EstadoDeSuministro;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
}

/** Lo que se manda para dar alimento a un lote. */
export interface DatosDeSuministro {
  fecha: string;
  articuloId: string;
  bodegaId: string;
  cantidad: string;
  kilos: string | null;
  /** El lote de Inventarios del que sale, si el artículo maneja lotes. */
  loteId: string | null;
  observaciones: string | null;
}

export interface FiltrosDeSuministros {
  loteId?: string;
  articuloId?: string;
  desde?: string;
  hasta?: string;
}

const RUTA = '/ganaderia/suministros';

export class ApiSuministros {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeSuministros = {}) {
    return this.http.obtener<Suministro[]>(RUTA, { ...filtros });
  }

  registrar(loteId: string, datos: DatosDeSuministro) {
    return this.http.crear<Suministro>(`/ganaderia/lotes/${loteId}/suministros`, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Suministro>(`${RUTA}/${id}/anulacion`, { motivo });
  }
}

export const apiSuministros = new ApiSuministros(clienteHttp);
