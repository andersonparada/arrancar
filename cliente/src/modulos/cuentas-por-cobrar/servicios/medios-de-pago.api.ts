import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Medio de pago tal como lo manda el servidor. */
export interface MedioDePago {
  id: string;
  nombre: string;
  /** Solo los cuatro medios de sistema la llevan; el resto, `null`. */
  claveDeSistema: 'efectivo' | 'tarjeta' | 'transferencia' | 'cheque' | null;
  esEfectivo: boolean;
  pideReferencia: boolean;
  activo: boolean;
}

export type DatosMedioDePago = Omit<MedioDePago, 'id' | 'claveDeSistema'>;

const RUTA = '/cuentas-por-cobrar/medios-de-pago';

export class ApiMediosDePago {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<MedioDePago[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<MedioDePago>(`${RUTA}/${id}`);
  }

  crear(datos: DatosMedioDePago) {
    return this.http.crear<MedioDePago>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosMedioDePago) {
    return this.http.reemplazar<MedioDePago>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiMediosDePago = new ApiMediosDePago(clienteHttp);
