import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  DatosDeAnulacionDePago,
  DatosDeLiquidacion,
  DatosDeReparto,
  DatosDeRetiro,
  EstadoDelRetiro,
  Pago,
  Retiro,
} from './pagos.tipos';

const RUTA = '/planilla/retiros';

/** Los retiros de efectivo para pagar sueldos: abrir, repartir entre recibos, liquidar y anular. */
export class ApiRetiros {
  constructor(private readonly http: ClienteHttp) {}

  listar(estado?: EstadoDelRetiro) {
    return this.http.obtener<Retiro[]>(RUTA, estado ? { estado } : undefined);
  }

  obtener(id: string) {
    return this.http.obtener<Retiro>(`${RUTA}/${id}`);
  }

  abrir(datos: DatosDeRetiro) {
    return this.http.crear<Retiro>(RUTA, datos);
  }

  repartir(id: string, datos: DatosDeReparto) {
    return this.http.crear<Pago>(`${RUTA}/${id}/repartir`, datos);
  }

  liquidar(id: string, datos: DatosDeLiquidacion) {
    return this.http.crear<Retiro>(`${RUTA}/${id}/liquidar`, datos);
  }

  anular(id: string, datos: DatosDeAnulacionDePago) {
    return this.http.crear<Retiro>(`${RUTA}/${id}/anular`, datos);
  }
}

export const apiRetiros = new ApiRetiros(clienteHttp);
