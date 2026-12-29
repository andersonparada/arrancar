import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { MedidaDeRubro } from './rubros.api';

export type SentidoDelDinero = 'entra' | 'sale';
export type ClaseDeImpuesto = 'iva' | 'isr' | 'ict';
export type AccionDeMarca = 'ya_se_hizo' | 'mover' | 'quitar';
export type ListaDeAtrasados = 'porResponder' | 'sinConfirmar';

/** Un total y, si el usuario puede verlo, de qué se compone. */
export interface GrupoDeDinero {
  titulo: string;
  total: string;
  detalle: { nombre: string; monto: string }[] | null;
}

export interface LineaDeDinero {
  origen: string;
  concepto: string | null;
  sentido: SentidoDelDinero;
  monto: string;
}

export interface ImpuestoDelMes {
  clase: ClaseDeImpuesto;
  monto: string;
  calculado: string | null;
  ajustado: boolean;
  motivo: string | null;
}

export interface MesDeDinero {
  mes: string;
  empieza: string;
  entra: string;
  sale: string;
  termina: string;
  lineas: LineaDeDinero[];
  impuestos: ImpuestoDelMes[];
}

/** Algo previsto de un renglón y un mes. `monto` es el dinero; `sinIva`, en lo que se marca. */
export interface PendienteDeDinero {
  renglonId: string;
  rubro: string;
  mes: string;
  monto: string;
  sinIva: string;
  /** El dinero se mueve estos meses después de `mes`; moverlo a otro mes los conserva. */
  mesesParaPagar: number;
  sentido: SentidoDelDinero;
  mide: MedidaDeRubro;
}

export interface PrevistoPorPagar extends PendienteDeDinero {
  mesDePago: string;
}

export interface MarcaHecha {
  id: string;
  renglonId: string;
  rubro: string;
  accion: AccionDeMarca;
  monto: string;
  mesOrigen: string;
  mesNuevo: string | null;
}

export interface SiembraConDinero {
  nombre: string;
  presupuestado: string | null;
  gastado: string;
  porMes: { mes: string; monto: string }[];
  fechaDeCosecha: string | null;
  cantidadEsperada: string | null;
}

/** «Dinero por mes», tal como lo manda el servidor. */
export interface DineroPorMes {
  hoy: string;
  empieza: string;
  saldos: GrupoDeDinero[];
  meses: MesDeDinero[];
  primerMesEnQueFalta: { mes: string; falta: string } | null;
  porResponder: PendienteDeDinero[];
  previsto: PrevistoPorPagar[];
  sinConfirmar: PendienteDeDinero[];
  leDebenVencido: GrupoDeDinero[];
  seguimientos: MarcaHecha[];
  siembras: { soloLasQueVe: boolean; siembras: SiembraConDinero[] } | null;
  avisos: string[];
  incompleto: boolean;
  conVentas: boolean;
}

export interface SolicitudDeMarca {
  renglonId: string;
  accion: AccionDeMarca;
  mes: string;
  monto: string | null;
  mesNuevo: string | null;
  claveDeIdempotencia: string;
}

export interface SolicitudDeImpuesto {
  mes: string;
  clase: ClaseDeImpuesto;
  monto: string;
  motivo: string | null;
}

const RUTA = '/presupuestos/dinero';

export class ApiDinero {
  constructor(private readonly http: ClienteHttp) {}

  obtener(meses: number) {
    return this.http.obtener<DineroPorMes>(`${RUTA}?meses=${meses}`);
  }

  exportar(meses: number) {
    return this.http.descargar(`${RUTA}/exportar?meses=${meses}`);
  }

  marcar(solicitud: SolicitudDeMarca) {
    return this.http.crear<void>(`${RUTA}/marcas`, solicitud);
  }

  quitarAtrasados(lista: ListaDeAtrasados) {
    return this.http.crear<{ quitados: number }>(`${RUTA}/marcas/quitar-atrasados`, { lista });
  }

  deshacer(marcaId: string) {
    return this.http.eliminar(`${RUTA}/marcas/${marcaId}`);
  }

  cambiarImpuesto(solicitud: SolicitudDeImpuesto) {
    return this.http.reemplazar<void>(`${RUTA}/impuestos`, solicitud);
  }

  volverAlCalculado(mes: string, clase: ClaseDeImpuesto) {
    return this.http.eliminar(`${RUTA}/impuestos?mes=${mes}&clase=${clase}`);
  }
}

export const apiDinero = new ApiDinero(clienteHttp);
