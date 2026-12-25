import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  AvisoDeDeclaracion,
  CuotaMinima,
  Declaracion,
  DatosDeAnulacionDeDeclaracion,
  DatosDePagoABanco,
  DatosDePagoDeIsr,
  DatosDePresentacion,
  IsrDelMes,
  PagoDeIsr,
  ResultadoDePreparar,
} from './declaraciones.tipos';

export type * from './declaraciones.tipos';

const RUTA = '/planilla/declaraciones';
const RUTA_ISR = '/planilla/isr-retenido';

/** La declaración mensual del IGSS. Preparar, presentar, pagar y anular exigen además ver montos. */
export class ApiDeclaraciones {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<Declaracion[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Declaracion>(`${RUTA}/${id}`);
  }

  /** El estimado por persona de la cuota mínima, como quedó al preparar. */
  cuotaMinima(id: string) {
    return this.http.obtener<CuotaMinima>(`${RUTA}/${id}/cuota-minima`);
  }

  /** Lo pendiente con el IGSS y la SAT (sin cifras). */
  avisos() {
    return this.http.obtener<AvisoDeDeclaracion[]>(`${RUTA}/avisos`);
  }

  /** Con el mes cerrado crea la declaración; con el mes en curso solo devuelve la vista previa. */
  preparar(mes: string) {
    return this.http.crear<ResultadoDePreparar>(RUTA, { mes });
  }

  presentar(id: string, datos: DatosDePresentacion) {
    return this.http.crear<Declaracion>(`${RUTA}/${id}/presentada`, datos);
  }

  pagar(id: string, datos: DatosDePagoABanco) {
    return this.http.crear<Declaracion>(`${RUTA}/${id}/pagar`, datos);
  }

  anular(id: string, datos: DatosDeAnulacionDeDeclaracion) {
    return this.http.crear<Declaracion>(`${RUTA}/${id}/anular`, datos);
  }
}

/** El ISR retenido de cada mes y su pago a la SAT (mismos permisos que la declaración). */
export class ApiIsrRetenido {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<PagoDeIsr[]>(RUTA_ISR);
  }

  delMes(mes: string) {
    return this.http.obtener<IsrDelMes>(`${RUTA_ISR}/del-mes`, { mes });
  }

  pagar(datos: DatosDePagoDeIsr) {
    return this.http.crear<PagoDeIsr>(RUTA_ISR, datos);
  }

  anular(pagoId: string, datos: DatosDeAnulacionDeDeclaracion) {
    return this.http.crear<PagoDeIsr>(`${RUTA_ISR}/${pagoId}/anular`, datos);
  }
}

export const apiDeclaraciones = new ApiDeclaraciones(clienteHttp);
export const apiIsrRetenido = new ApiIsrRetenido(clienteHttp);
