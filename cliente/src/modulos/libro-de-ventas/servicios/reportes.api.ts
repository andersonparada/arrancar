import { clienteHttp, type ArchivoDescargado, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Los siete reportes; la clave es también la ruta del servidor. */
export type ClaveDeReporte =
  | 'debito-fiscal'
  | 'retenciones-recibidas'
  | 'retenciones-sin-constancia'
  | 'ventas-por-cliente'
  | 'ventas-por-concepto'
  | 'ventas-de-activos-fijos'
  | 'ventas-del-anio-del-pequeno-contribuyente';

/** Todo el dinero viaja como texto con dos decimales y con signo (la nota de crédito resta). */
export interface MesDeDebito {
  periodo: string;
  bienes: string;
  servicios: string;
  exentoYNoAfecto: string;
  exportacion: string;
  debitoDeFacturas: string;
  debitoDeNotasDeDebito: string;
  debitoDeNotasDeCredito: string;
  debitoFiscal: string;
}

export interface RetencionRecibida {
  periodoDeAplicacion: string;
  cliente: string;
  nitDelCliente: string | null;
  impuesto: 'iva' | 'isr';
  origen: string;
  nombreDeLaRegla: string;
  documento: string | null;
  fechaDelDocumento: string | null;
  constancia: string | null;
  fechaDeLaConstancia: string | null;
  estado: 'con_constancia' | 'descontada_sin_constancia' | 'esperada';
  base: string;
  monto: string;
}

export interface TotalDeGrupoDeRetencion {
  conConstancia: string;
  sinConstancia: string;
  total: string;
}

export interface ClienteSinConstancia {
  clienteId: string;
  cliente: string;
  nitDelCliente: string | null;
  cantidad: number;
  total: string;
  porTramo: [string, string, string, string];
  masAntiguaDesde: string;
  diasDeLaMasAntigua: number;
}

export interface VentaDeCliente {
  clienteId: string | null;
  nit: string;
  cliente: string;
  documentos: number;
  ventas: string;
  notasDeCredito: string;
  ventasNetas: string;
  ivaNeto: string;
  totalNeto: string;
}

export interface VentaDeConcepto {
  concepto: string;
  tipo: 'bien' | 'servicio';
  lineas: number;
  base: string;
  iva: string;
  total: string;
}

export interface VentaDeActivoFijo {
  documentoId: string;
  fecha: string;
  tipoDte: string | null;
  serie: string | null;
  numero: string;
  nit: string;
  cliente: string;
  descripcion: string | null;
  base: string;
  iva: string;
  total: string;
  procesadoEnDestino: boolean;
}

export interface MesDelLimite {
  periodo: string;
  ventas: string;
  acumulado: string;
  porcentajeDelLimite: string | null;
  aviso: string | null;
}

interface ConRango {
  desde: string;
  hasta: string;
}

export type GrupoDeRetencion = 'iva' | 'isr' | 'facturaEspecial';

export interface ResultadosDeReportes {
  'debito-fiscal': ConRango & { meses: MesDeDebito[]; total: Omit<MesDeDebito, 'periodo'> };
  'retenciones-recibidas': ConRango & {
    filas: RetencionRecibida[];
    total: { base: string; monto: string; grupos: Record<GrupoDeRetencion, TotalDeGrupoDeRetencion> };
  };
  'retenciones-sin-constancia': {
    corte: string;
    tramos: string[];
    clientes: ClienteSinConstancia[];
    total: string;
    cantidad: number;
  };
  'ventas-por-cliente': ConRango & {
    filas: VentaDeCliente[];
    total: Omit<VentaDeCliente, 'clienteId' | 'nit' | 'cliente'>;
  };
  'ventas-por-concepto': ConRango & {
    filas: VentaDeConcepto[];
    total: Omit<VentaDeConcepto, 'concepto' | 'tipo'>;
  };
  'ventas-de-activos-fijos': ConRango & {
    filas: VentaDeActivoFijo[];
    total: { base: string; iva: string; total: string };
  };
  'ventas-del-anio-del-pequeno-contribuyente': {
    anio: number;
    limite: string | null;
    ventasDelAnio: string;
    meses: MesDelLimite[];
  };
}

/** Lo que se pide a un reporte; cada uno usa solo lo suyo: rango (`AAAA-MM`), corte (`AAAA-MM-DD`) o año. */
export interface ConsultaDeReporte {
  desde?: string;
  hasta?: string;
  corte?: string;
  anio?: string;
}

const RAIZ = '/libro-de-ventas/reportes';

/** Los reportes de ventas y de retenciones recibidas. */
export class ApiReportes {
  constructor(private readonly http: ClienteHttp) {}

  obtener<C extends ClaveDeReporte>(clave: C, consulta: ConsultaDeReporte): Promise<ResultadosDeReportes[C]> {
    return this.http.obtener<ResultadosDeReportes[C]>(`${RAIZ}/${clave}`, { ...consulta });
  }

  exportar(clave: ClaveDeReporte, consulta: ConsultaDeReporte): Promise<ArchivoDescargado> {
    return this.http.descargar(`${RAIZ}/${clave}/exportar`, { ...consulta });
  }
}

export const apiReportes = new ApiReportes(clienteHttp);
