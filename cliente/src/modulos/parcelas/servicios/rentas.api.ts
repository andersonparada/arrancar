import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type EstadoDeCuota = 'pendiente' | 'documentada' | 'omitida';
export type LadoDeContrato = 'recibido' | 'otorgado';
export type FormaDeRenta = 'dinero' | 'especie_cantidad' | 'especie_porcentaje';

/** Una cuota del calendario de rentas tal como la manda el servidor; el dinero viaja como texto. */
export interface CuotaDeRenta {
  id: string;
  contratoId: string;
  numero: number;
  vencimiento: string;
  periodoDesde: string;
  periodoHasta: string;
  monto: string | null;
  cantidad: string | null;
  estado: EstadoDeCuota;
  referencia: string | null;
  marcadaEn: string | null;
  motivoDeOmision: string | null;
}

/** Una cuota de la lista de rentas, con lo del contrato que hace falta para reconocerla. */
export interface CuotaDeLaLista extends CuotaDeRenta {
  contratoNumero: number;
  contratoAnio: number;
  contraparte: string;
  lado: LadoDeContrato;
  clase: string;
  localidadId: string;
  localidadNombre: string;
  formaDeRenta: FormaDeRenta;
  moneda: string | null;
  unidadDeEspecie: string | null;
  porcentajeDeCosecha: string | null;
  producto: string | null;
}

/** Los filtros que entiende la lista de rentas del servidor. */
export interface FiltrosDeCuotas {
  contratoId?: string;
  localidadId?: string;
  lado?: LadoDeContrato;
  estado?: EstadoDeCuota;
  /** Las que vencen a más tardar ese día. */
  venceAntesDe?: string;
}

export class ApiRentas {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeCuotas) {
    return this.http.obtener<CuotaDeLaLista[]>('/parcelas/rentas', { ...filtros });
  }

  /** Marca la cuota como documentada (llegó la factura o se cobró); la referencia es un texto libre. */
  marcar(cuotaId: string, referencia: string | null) {
    return this.http.crear<CuotaDeRenta>(`/parcelas/rentas/${cuotaId}/marcar`, { referencia });
  }

  /** Devuelve a pendiente una cuota marcada por error. */
  desmarcar(cuotaId: string) {
    return this.http.crear<CuotaDeRenta>(`/parcelas/rentas/${cuotaId}/desmarcar`);
  }

  /** Omite la cuota (renta condonada, contrato terminado…) con su motivo. */
  omitir(cuotaId: string, motivo: string) {
    return this.http.crear<CuotaDeRenta>(`/parcelas/rentas/${cuotaId}/omitir`, { motivo });
  }
}

export const apiRentas = new ApiRentas(clienteHttp);
