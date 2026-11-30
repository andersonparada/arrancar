import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Un corte de tarjeta: el estado de cuenta del emisor, tal como lo manda el servidor. */
export interface CorteDeTarjeta {
  id: string;
  cuentaBancariaId: string;
  fechaDeCorte: string;
  fechaLimiteDePago: string;
  /** Como lo dice el emisor: positivo = a cargo de la empresa («Saldo por pagar»). */
  saldoAlCorte: string;
  pagoMinimo: string | null;
  /** El pago que evita intereses. */
  pagoDeContado: string | null;
  observaciones: string | null;
  /** La conciliación que usa el corte; `null` si aún no se concilia (entonces se puede eliminar). */
  conciliacionId: string | null;
}

export interface DatosDeCorte {
  fechaDeCorte: string;
  fechaLimiteDePago: string;
  saldoAlCorte: string;
  pagoMinimo: string | null;
  pagoDeContado: string | null;
  observaciones: string | null;
}

/** Los cortes de las tarjetas de crédito: registrar, corregir y eliminar el estado de cuenta del emisor. */
export class ApiCortesDeTarjeta {
  constructor(private readonly http: ClienteHttp) {}

  /** Los cortes de la tarjeta, del más reciente al más antiguo. */
  listar(cuentaBancariaId: string) {
    return this.http.obtener<CorteDeTarjeta[]>(`/bancos/cuentas-bancarias/${cuentaBancariaId}/cortes`);
  }

  registrar(cuentaBancariaId: string, datos: DatosDeCorte) {
    return this.http.crear<CorteDeTarjeta>('/bancos/cortes-de-tarjeta', { cuentaBancariaId, ...datos });
  }

  corregir(id: string, datos: DatosDeCorte) {
    return this.http.reemplazar<CorteDeTarjeta>(`/bancos/cortes-de-tarjeta/${id}`, datos);
  }

  /** Solo un corte sin conciliación; con motivo. */
  eliminar(id: string, motivo: string) {
    return this.http.crear<void>(`/bancos/cortes-de-tarjeta/${id}/eliminar`, { motivo });
  }
}

export const apiCortesDeTarjeta = new ApiCortesDeTarjeta(clienteHttp);
