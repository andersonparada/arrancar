import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** De cada persona solo interesa para elegirla: quién es y su código. */
export interface TrabajadorParaSaldo {
  id: string;
  nombre: string;
  codigo: string;
}

/** Las personas que se pueden elegir al cargar un saldo inicial: las de relación vigente al corte, activas o no. */
export class ApiTrabajadoresParaSaldos {
  constructor(private readonly http: ClienteHttp) {}

  alCorte() {
    return this.http.obtener<TrabajadorParaSaldo[]>('/planilla/saldos-iniciales/personas');
  }
}

export const apiTrabajadoresParaSaldos = new ApiTrabajadoresParaSaldos(clienteHttp);
