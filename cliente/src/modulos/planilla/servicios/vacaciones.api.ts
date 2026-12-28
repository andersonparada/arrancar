import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Cómo se le pagan las vacaciones. */
export type PagoDeVacaciones = 'planilla' | 'con_su_sueldo' | 'ya_pagado';

/** Lo que se escribe de un goce. */
export interface SolicitudDeGoce {
  trabajadorId: string;
  primerDia: string;
  diasHabiles: string;
  pago: PagoDeVacaciones;
  observaciones: string | null;
  sabadoNoSeTrabaja: boolean;
}

export interface DiaDelGoce {
  fecha: string;
  tipo: 'habil' | 'medio_asueto' | 'asueto' | 'descanso';
}

/** El dinero del goce; llega `null` a quien no ve montos. */
export interface PagoDelGoce {
  ventanaDesde: string;
  ventanaHasta: string;
  metodo: 'salario_vigente' | 'promedio';
  tramos: { dias: number; salarioDiario: string }[];
  total: string;
}

export interface GoceCalculado {
  primerDia: string;
  ultimoDia: string;
  regreso: string;
  diasCalendario: number;
  diasHabiles: string;
  dias: DiaDelGoce[];
  saldo: string | null;
  parte: number;
  cruces: { fecha: string; tipo: string }[];
  avisos: { codigo: string; detalle: string | null }[];
  pago: PagoDelGoce | null;
}

export type GoceRegistrado = GoceCalculado & { novedadId: string };

const RUTA = '/planilla/vacaciones';

/** El goce de vacaciones y su constancia para firma o huella. */
export class ApiVacaciones {
  constructor(private readonly http: ClienteHttp) {}

  /** Solo muestra: no guarda nada. */
  calcular(solicitud: SolicitudDeGoce) {
    return this.http.crear<GoceCalculado>(`${RUTA}/calcular`, solicitud);
  }

  registrar(solicitud: SolicitudDeGoce) {
    return this.http.crear<GoceRegistrado>(RUTA, solicitud);
  }

  constanciaDelGoce(novedadId: string) {
    return this.http.descargar(`${RUTA}/${novedadId}/constancia.pdf`);
  }

  constanciasDeLaPlanilla(planillaId: string) {
    return this.http.descargar(`/planilla/planillas/${planillaId}/constancias-de-vacaciones.pdf`);
  }
}

export const apiVacaciones = new ApiVacaciones(clienteHttp);
