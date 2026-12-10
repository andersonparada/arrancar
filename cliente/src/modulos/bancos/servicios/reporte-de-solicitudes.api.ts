import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { EstadoDeSolicitud, TipoDeSolicitud } from './solicitudes.api';

/** Cada solicitud del reporte, con sus tiempos. */
export interface FilaDelReporteDeSolicitudes {
  numero: number;
  anioDeNumero: number;
  tipo: TipoDeSolicitud;
  estado: EstadoDeSolicitud;
  fecha: string;
  cuentaBancariaNombre: string;
  cuentaDestinoNombre: string | null;
  beneficiario: string | null;
  monto: string;
  solicitadaPorNombre: string;
  solicitadaEn: string;
  aprobadores: string[];
  resueltaPorNombre: string | null;
  resueltaEn: string | null;
  /** Horas entre pedirla y resolverla; nulo si sigue pendiente. */
  horasParaResolver: number | null;
  motivo: string | null;
}

/** Cuántas solicitudes hay por estado y cuánto suman. */
export interface TotalDeSolicitudesPorEstado {
  estado: EstadoDeSolicitud;
  cantidad: number;
  monto: string;
}

export interface ReporteDeSolicitudes {
  filas: FilaDelReporteDeSolicitudes[];
  totales: TotalDeSolicitudesPorEstado[];
}

/** Lo que se pide al servidor; lo que falte no filtra. */
export interface FiltroDelReporteDeSolicitudes {
  estado?: EstadoDeSolicitud;
  tipo?: TipoDeSolicitud;
  cuentaBancariaId?: string;
  desde?: string;
  hasta?: string;
  [clave: string]: string | undefined;
}

const RUTA = '/bancos/solicitudes/reporte';

/** «Solicitudes de pago» es reporte: se ve, se imprime y se exporta a Excel con el mismo filtro. */
export class ApiReporteDeSolicitudes {
  constructor(private readonly http: ClienteHttp) {}

  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  reporte(filtro: FiltroDelReporteDeSolicitudes) {
    return this.http.obtener<ReporteDeSolicitudes>(RUTA, filtro);
  }
}

export const apiReporteDeSolicitudes = new ApiReporteDeSolicitudes(clienteHttp);
