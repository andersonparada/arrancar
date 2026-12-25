import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  AnticipoDelRetiro,
  AvisoDePago,
  ConstanciaDeEntrega,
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

  /** Los anticipos asignados o entregados con el efectivo de este retiro. */
  anticipos(id: string) {
    return this.http.obtener<AnticipoDelRetiro[]>(`${RUTA}/${id}/anticipos`);
  }

  asignarAnticipo(id: string, descuentoId: string) {
    return this.http.crear<{ advertencias: AvisoDePago[] }>(`${RUTA}/${id}/anticipos`, { descuentoId });
  }

  quitarAnticipo(id: string, descuentoId: string) {
    return this.http.crear<void>(`${RUTA}/${id}/anticipos/${descuentoId}/quitar`, {});
  }

  /** Solo el custodio; la persona firma o pone su huella. */
  entregarAnticipo(id: string, descuentoId: string, constancia: ConstanciaDeEntrega) {
    return this.http.crear<{ advertencias: AvisoDePago[] }>(`${RUTA}/${id}/anticipos/${descuentoId}/entregar`, {
      constancia,
    });
  }

  deshacerEntregaDeAnticipo(id: string, descuentoId: string, motivo: string) {
    return this.http.crear<{ advertencias: AvisoDePago[] }>(`${RUTA}/${id}/anticipos/${descuentoId}/deshacer-entrega`, {
      motivo,
    });
  }

  anular(id: string, datos: DatosDeAnulacionDePago) {
    return this.http.crear<Retiro>(`${RUTA}/${id}/anular`, datos);
  }
}

export const apiRetiros = new ApiRetiros(clienteHttp);
