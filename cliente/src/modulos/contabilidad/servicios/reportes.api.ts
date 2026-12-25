import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { TipoDePartida } from './partidas.api';

/* Los reportes tal como los devuelve el servidor. El dinero viaja como texto; un saldo con signo es positivo si es deudor. */

export interface LineaDelDiario {
  numero: number;
  cuentaId: string;
  cuentaCodigo: string;
  cuentaNombre: string;
  debe: string;
  haber: string;
  descripcion: string | null;
}

export interface PartidaDelDiario {
  id: string;
  numero: number;
  numeroDeDiario: number | null;
  fecha: string;
  tipo: TipoDePartida;
  anulada: boolean;
  glosa: string;
  total: string;
  lineas: LineaDelDiario[];
}

export interface Diario {
  partidas: PartidaDelDiario[];
  total: number;
  debe: string;
  haber: string;
}

export interface MovimientoDeLibro {
  partidaId: string;
  numero: number;
  numeroDeDiario: number | null;
  fecha: string;
  tipo: TipoDePartida;
  glosa: string;
  descripcion: string | null;
  debe: string;
  haber: string;
  saldo: string;
}

export interface MayorDeCuenta {
  cuentaId: string;
  codigo: string;
  nombre: string;
  saldoAnterior: string;
  movimientos: MovimientoDeLibro[];
  debe: string;
  haber: string;
  saldoFinal: string;
}

export interface Mayor {
  cuentas: MayorDeCuenta[];
  total: number;
}

export interface SaldoEnColumnas {
  deudor: string;
  acreedor: string;
}

export interface FilaDelBalance {
  cuentaId: string;
  codigo: string;
  nombre: string;
  nivel: number;
  esDeDetalle: boolean;
  saldoInicial: SaldoEnColumnas;
  debe: string;
  haber: string;
  saldoFinal: SaldoEnColumnas;
}

export interface BalanceDeComprobacion {
  desde: string;
  hasta: string;
  filas: FilaDelBalance[];
  totales: { saldoInicial: SaldoEnColumnas; debe: string; haber: string; saldoFinal: SaldoEnColumnas };
  cuadra: boolean;
}

export interface AuxiliarDeTercero {
  terceroId: string;
  nombre: string;
  saldoAnterior: string;
  movimientos: MovimientoDeLibro[];
  debe: string;
  haber: string;
  saldoFinal: string;
}

/** Lo que mueve la cuenta sin decir de quién es; `movimientosOmitidos` si el detalle pasó del tope. */
export interface AuxiliarSinTercero {
  saldoAnterior: string;
  debe: string;
  haber: string;
  saldoFinal: string;
  movimientos: MovimientoDeLibro[];
  movimientosOmitidos: boolean;
  /** Si al final del rango ya no queda nada por asignar, no hay aviso. */
  porAsignar: boolean;
}

export interface AuxiliarPorTercero {
  cuentaId: string;
  cuentaCodigo: string;
  cuentaNombre: string;
  terceros: AuxiliarDeTercero[];
  saldoFinal: string;
  pideTercero: boolean;
  sinTercero: AuxiliarSinTercero | null;
  saldoDelMayor: string;
}

export interface HechoSinPartida {
  origen: 'hecho' | 'evento';
  eventoId: string;
  nombre: string;
  fecha: string;
  /** `sin_partida` solo sale con su motivo: no queda nada por hacer. */
  estado: 'con_error' | 'pendiente' | 'sin_procesar' | 'sin_partida';
  errorCodigo: string | null;
  errorDetalle: string | null;
}

export interface PartidaDeUnOrigen {
  modulo: string;
  documentoId: string;
  partidaId: string;
  numero: number | null;
  fecha: string;
  tipo: TipoDePartida;
  estado: string;
  glosa: string;
  total: string;
  esReversa: boolean;
}

export interface DiferenciaDeCuadratura {
  cuentaId: string;
  cuenta: string;
  modulos: string[];
  roles: string[];
  auxiliares: string;
  mayor: string;
  diferencia: string;
  /** Lo que el Mayor asienta en otra fecha, y lo que de verdad queda sin explicar. */
  conciliatorias: string;
  sinExplicar: string;
  documentos: DocumentoConciliatorio[];
}

export interface DocumentoConciliatorio {
  partidaId: string;
  numero: number | null;
  descripcion: string;
  tipo: 'asentada_despues' | 'baja_asentada_despues' | 'anulada_despues';
  fechaDelHecho: string;
  fecha: string;
  fechaDeAnulacion: string | null;
  monto: string;
}

export interface SaldoSinEnlace {
  modulo: string;
  rol: string;
  llave: string | null;
  monto: string;
}

export interface Cuadraturas {
  corte: string;
  /** Cada cuenta que se comparó, cuadre o no. */
  comparadas: DiferenciaDeCuadratura[];
  diferencias: DiferenciaDeCuadratura[];
  sinEnlace: SaldoSinEnlace[];
  pendientes: Array<{ modulo: string; mensaje: string }>;
  cuadra: boolean;
  conciliado: { documentos: number; monto: string };
}

export interface PaginaDeReporte<T> {
  elementos: T[];
  total: number;
}

/** Lo que se manda al servidor: solo los filtros con valor. */
export type ConsultaDeReporte = Record<string, string | number | boolean | undefined>;

const RUTA = '/contabilidad/reportes';

export class ApiReportes {
  constructor(private readonly http: ClienteHttp) {}

  diario(consulta: ConsultaDeReporte) {
    return this.http.obtener<Diario>(`${RUTA}/diario`, consulta);
  }

  mayor(consulta: ConsultaDeReporte) {
    return this.http.obtener<Mayor>(`${RUTA}/mayor`, consulta);
  }

  balance(consulta: ConsultaDeReporte) {
    return this.http.obtener<BalanceDeComprobacion>(`${RUTA}/balance-de-comprobacion`, consulta);
  }

  auxiliar(consulta: ConsultaDeReporte) {
    return this.http.obtener<AuxiliarPorTercero>(`${RUTA}/auxiliar-por-tercero`, consulta);
  }

  /** Marca resuelto a mano un pendiente, con su motivo y, si la hubo, el número de la partida. */
  resolverHecho(eventoId: string, datos: { motivo: string; partida?: string | undefined }) {
    return this.http.crear<void>(`/contabilidad/hechos/${eventoId}/resolver`, datos);
  }

  /** El Excel de un reporte, con los mismos filtros de la pantalla. */
  exportar(reporte: string, consulta: ConsultaDeReporte) {
    return this.http.descargar(`${RUTA}/${reporte}/exportar`, consulta);
  }

  hechosSinPartida(consulta: ConsultaDeReporte) {
    return this.http.obtener<PaginaDeReporte<HechoSinPartida>>(`${RUTA}/hechos-sin-partida`, consulta);
  }

  partidasPorOrigen(consulta: ConsultaDeReporte) {
    return this.http.obtener<PaginaDeReporte<PartidaDeUnOrigen>>(`${RUTA}/partidas-por-origen`, consulta);
  }

  cuadraturas(consulta: ConsultaDeReporte) {
    return this.http.obtener<Cuadraturas>(`${RUTA}/cuadraturas`, consulta);
  }
}

export const apiReportes = new ApiReportes(clienteHttp);
