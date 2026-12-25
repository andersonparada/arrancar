import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  AvisoDePago,
  ArchivoDeBanca,
  ConstanciaDeEntrega,
  DatosDeAnulacionDePago,
  DatosDeCheques,
  DatosDePagoSinBanco,
  DatosDeTransferencia,
  FiltroDePagos,
  Pago,
} from './pagos.tipos';

export type * from './pagos.tipos';

const RUTA = '/planilla/pagos';

/** Los pagos de planilla. Cada ruta exige el permiso de su acción; pagar además exige ver montos. */
export class ApiPagos {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtro: FiltroDePagos = {}) {
    return this.http.obtener<Pago[]>(RUTA, { ...filtro });
  }

  obtener(id: string) {
    return this.http.obtener<Pago>(`${RUTA}/${id}`);
  }

  transferir(datos: DatosDeTransferencia) {
    return this.http.crear<Pago>(`${RUTA}/transferencia`, datos);
  }

  /** Un cheque por recibo: devuelve un pago por cada uno. */
  pagarConCheques(datos: DatosDeCheques) {
    return this.http.crear<Pago[]>(`${RUTA}/cheques`, datos);
  }

  pagarSinBanco(datos: DatosDePagoSinBanco) {
    return this.http.crear<Pago>(`${RUTA}/sin-banco`, datos);
  }

  anular(id: string, datos: DatosDeAnulacionDePago) {
    return this.http.crear<Pago>(`${RUTA}/${id}/anular`, datos);
  }

  /** Solo el custodio del retiro marca la entrega; cada recibo dice si la persona firmó o puso huella. */
  entregar(id: string, entregas: { reciboId: string; constancia: ConstanciaDeEntrega }[]) {
    return this.http.crear<Pago>(`${RUTA}/${id}/entregas`, { entregas });
  }

  /** Las cuentas completas para la banca en línea; cada vez que se pide queda auditado. */
  /** Para una entrega marcada por error: la persona no recibió el dinero. */
  deshacerEntrega(id: string, datos: { reciboId: string; motivo: string }) {
    return this.http.crear<Pago & { advertencias?: AvisoDePago[] }>(`${RUTA}/${id}/entregas/deshacer`, datos);
  }

  archivoDeBanca(id: string) {
    return this.http.obtener<ArchivoDeBanca>(`${RUTA}/${id}/archivo-de-banca`);
  }
}

export const apiPagos = new ApiPagos(clienteHttp);
