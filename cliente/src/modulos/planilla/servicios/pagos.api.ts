import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  ArchivoDeBanca,
  ConstanciaDeEntrega,
  DatosDeAnulacionDePago,
  DatosDeCheques,
  DatosDeCorreccionDePago,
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

  /** «El dinero sí se entregó, pero anoté mal un dato»: responde el pago que queda vigente, con sus avisos. */
  corregir(id: string, datos: DatosDeCorreccionDePago) {
    return this.http.crear<Pago>(`${RUTA}/${id}/corregir`, datos);
  }

  /** Solo el custodio del retiro marca la entrega; cada recibo dice si la persona firmó o puso huella. */
  entregar(id: string, entregas: { reciboId: string; constancia: ConstanciaDeEntrega }[]) {
    return this.http.crear<Pago>(`${RUTA}/${id}/entregas`, { entregas });
  }

  /** Las cuentas completas para la banca en línea; cada vez que se pide queda auditado. */
  /** Para una entrega marcada por error: la persona no recibió el dinero. */
  deshacerEntrega(id: string, datos: { reciboId: string; motivo: string }) {
    return this.http.crear<Pago>(`${RUTA}/${id}/entregas/deshacer`, datos);
  }

  archivoDeBanca(id: string) {
    return this.http.obtener<ArchivoDeBanca>(`${RUTA}/${id}/archivo-de-banca`);
  }
}

export const apiPagos = new ApiPagos(clienteHttp);
