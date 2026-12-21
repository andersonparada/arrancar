import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type {
  DatosDeAnticipo,
  DatosDeDescuento,
  DatosDePagoDeAnticipo,
  Descuento,
  DescuentoConAdvertencias,
  FiltroDeDescuentos,
  ResultadoDeAnticipo,
} from './descuentos.tipos';

export type * from './descuentos.tipos';

const RUTA = '/planilla/descuentos';

/** Descuentos programados (embargos, anticipos, deudas y voluntarios) y el pago de los anticipos. */
export class ApiDescuentos {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar(filtro: FiltroDeDescuentos = {}) {
    return this.http.obtener<Descuento[]>(RUTA, { ...filtro });
  }

  crear(datos: DatosDeDescuento) {
    return this.http.crear<DescuentoConAdvertencias>(RUTA, datos);
  }

  /** Corregir; el motivo es obligatorio si baja el monto total (es condonar). */
  corregir(id: string, datos: DatosDeDescuento & { motivo: string | null }) {
    return this.http.reemplazar<DescuentoConAdvertencias>(`${RUTA}/${id}`, datos);
  }

  terminar(id: string, motivo: string) {
    return this.http.crear<DescuentoConAdvertencias>(`${RUTA}/${id}/terminar`, { motivo });
  }

  anular(id: string, motivo: string) {
    return this.http.crear<DescuentoConAdvertencias>(`${RUTA}/${id}/anular`, { motivo });
  }

  /** Registra el anticipo y lo paga en el mismo paso. */
  registrarAnticipo(datos: DatosDeAnticipo) {
    return this.http.crear<ResultadoDeAnticipo>('/planilla/anticipos', datos);
  }

  /** Paga un anticipo que quedó «por pagar» (lo registró otra persona). */
  pagarAnticipo(id: string, pago: DatosDePagoDeAnticipo) {
    return this.http.crear<ResultadoDeAnticipo>(`/planilla/anticipos/${id}/pagar`, pago);
  }
}

export const apiDescuentos = new ApiDescuentos(clienteHttp);
