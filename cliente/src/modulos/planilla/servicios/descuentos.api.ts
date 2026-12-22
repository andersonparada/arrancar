import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type {
  Abono,
  AbonoConAdvertencias,
  DatosDeAbono,
  DatosDeReintegro,
  DatosDeAnticipo,
  DatosDePlanDeAnticipo,
  PlanDeAnticipo,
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

  obtener(id: string) {
    return this.http.obtener<Descuento>(`${RUTA}/${id}`);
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

  /** En una deuda con el patrono, `causa` dice si se registró por error o si se le perdona. */
  anular(id: string, motivo: string, causa?: 'registro_por_error' | 'condonacion') {
    return this.http.crear<DescuentoConAdvertencias>(`${RUTA}/${id}/anular`, { motivo, causa });
  }

  /** Registra el anticipo y lo paga en el mismo paso. */
  registrarAnticipo(datos: DatosDeAnticipo) {
    return this.http.crear<ResultadoDeAnticipo>('/planilla/anticipos', datos);
  }

  /** El plan de descuento de un anticipo con las reglas del servidor, sin guardar nada. */
  planDeAnticipo(datos: DatosDePlanDeAnticipo) {
    return this.http.crear<PlanDeAnticipo>('/planilla/anticipos/plan', datos);
  }

  listarAbonos(descuentoId: string) {
    return this.http.obtener<Abono[]>(`${RUTA}/${descuentoId}/abonos`);
  }

  /** Registra lo que la persona devolvió en efectivo; si deja el saldo en cero, el descuento termina. */
  abonar(descuentoId: string, datos: DatosDeAbono) {
    return this.http.crear<AbonoConAdvertencias>(`${RUTA}/${descuentoId}/abonos`, datos);
  }

  anularAbono(descuentoId: string, abonoId: string, motivo: string) {
    return this.http.crear<AbonoConAdvertencias>(`${RUTA}/${descuentoId}/abonos/${abonoId}/anular`, { motivo });
  }

  /** Devuelve a la persona lo que se le descontó de más (con la planilla o por Bancos). */
  reintegrar(descuentoId: string, datos: DatosDeReintegro) {
    return this.http.crear<AbonoConAdvertencias>(`${RUTA}/${descuentoId}/reintegros`, datos);
  }

  anularReintegro(descuentoId: string, reintegroId: string, motivo: string) {
    return this.http.crear<AbonoConAdvertencias>(`${RUTA}/${descuentoId}/reintegros/${reintegroId}/anular`, { motivo });
  }

  /** Paga un anticipo que quedó «por pagar» (lo registró otra persona). */
  pagarAnticipo(id: string, pago: DatosDePagoDeAnticipo) {
    return this.http.crear<ResultadoDeAnticipo>(`/planilla/anticipos/${id}/pagar`, pago);
  }
}

export const apiDescuentos = new ApiDescuentos(clienteHttp);
