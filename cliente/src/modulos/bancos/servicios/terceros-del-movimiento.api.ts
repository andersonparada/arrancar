import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Del tercero solo lo que hace falta para elegirlo. */
export interface TerceroDeBancos {
  id: string;
  nombreMostrar: string;
}

export interface AsignacionDeTercero {
  movimientoId: string;
  terceroId: string | null;
}

export interface ResultadoDeAsignacion {
  asignados: number;
  sinCambio: number;
}

/** De quién es el dinero de las notas y los cheques: a quiénes se puede elegir, dónde conviene y cómo indicarlo después. */
export class ApiTercerosDelMovimiento {
  constructor(private readonly http: ClienteHttp) {}

  /** Los clientes, proveedores y otros activos de la cuenta (pide `terceros.ver`). */
  listar() {
    return this.http.obtener<TerceroDeBancos[]>('/terceros', { activo: true });
  }

  /** Los conceptos cuya cuenta contable pide tercero; vacío sin Contabilidad. */
  quePidenTercero() {
    return this.http.obtener<{ conceptoIds: string[] }>('/bancos/conceptos/que-piden-tercero');
  }

  asignar(clase: 'notas' | 'cheques', asignaciones: AsignacionDeTercero[]) {
    return this.http.crear<ResultadoDeAsignacion>(`/bancos/${clase}/asignar-tercero`, { asignaciones });
  }
}

export const apiTercerosDelMovimiento = new ApiTercerosDelMovimiento(clienteHttp);
