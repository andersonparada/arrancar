import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Los controles de ventas y caja de la empresa; los montos viajan como texto con dos decimales. */
export interface Controles {
  /** Porcentaje de descuento que cualquier vendedor puede dar sin permiso especial. */
  topeDeDescuentoSinPermiso: number;
  /** Porcentaje máximo de descuento, aun con permiso. */
  topeMaximoDeDescuento: number;
  /** Gasto desde la caja a partir del cual hace falta comprobante y una segunda persona. */
  topeDeGasto: string;
  minutosDeBloqueo: number;
  sinExistencia: 'bloquear' | 'descarga_pendiente';
  /** Qué pasa con un lote vencido: nunca sale, o sale con la autorización de otra persona. */
  loteVencido: 'bloquear' | 'autorizar';
  alExcederElLimiteDeCredito: 'avisar' | 'pedir_permiso' | 'bloquear';
  arqueoCiego: 'segun_usuarios' | 'siempre' | 'nunca';
  /** Diferencia de caja que se acepta sin pedir motivo; máximo Q100. */
  toleranciaDeCierre: string;
}

const RUTA = '/cuentas-por-cobrar/controles';

export class ApiControles {
  constructor(private readonly http: ClienteHttp) {}

  obtener() {
    return this.http.obtener<Controles>(RUTA);
  }

  /** `motivo`: lo exige el servidor si cambia un tope, el crédito o los lotes vencidos. */
  guardar(controles: Controles & { motivo?: string }) {
    return this.http.reemplazar<Controles>(RUTA, controles);
  }
}

export const apiControles = new ApiControles(clienteHttp);
