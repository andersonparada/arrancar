import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { AplicacionRegistrada, DatosDeAplicacion } from './aplicaciones.api';
import type { CausaDeBaja, TipoDeBaja } from './bajas.api';
import type { EstadoDeRegistro } from './compras.api';
import type { SaldoDeCategoria } from './lotes.api';

export type EntradaAMano = 'alta_inicial' | 'nacimiento' | 'recibido_de_tercero' | 'otra_alta';
export type TipoDeMovimiento =
  | EntradaAMano
  | 'compra'
  | 'paso_entrada'
  | 'traslado_entrada'
  | 'muerte'
  | 'descarte'
  | 'baja'
  | 'paso_salida'
  | 'traslado_salida';

/** Una línea del libro de cabezas de un lote. */
export interface MovimientoDeLote {
  id: string;
  fecha: string;
  tipo: TipoDeMovimiento;
  categoria: string;
  cabezas: number;
  pesoTotalKg: string | null;
  detalle: string | null;
  compraId: string | null;
  bajaId: string | null;
  /** Cómo salieron las cabezas de una baja y, en la muerte, de qué. */
  baja?: { tipo: TipoDeBaja; causa: CausaDeBaja | null } | null;
  trasladoId: string | null;
  /** La camada de la que son (nacimiento o destete): se anula en la ficha de la cerda. */
  partoId?: string | null;
  /** La cerda de esa camada; nula si está en una finca que no se ve. */
  madreId?: string | null;
  retiroDeCarneHasta: string | null;
  retiroDeHuevosHasta?: string | null;
  estado: EstadoDeRegistro;
  motivoDeAnulacion: string | null;
}

export interface LibroDeLote {
  movimientos: MovimientoDeLote[];
  saldos: SaldoDeCategoria[];
  mortalidad: { entradas: number; muertes: number; porcentaje: number | null };
  /** Solo de los lechones; nula si el lote no ha tenido. */
  mortalidadDeLactancia?: { entradas: number; muertes: number; porcentaje: number | null } | null;
}

export interface DatosDeEntrada {
  tipo: EntradaAMano;
  fecha: string;
  categoria: string;
  cabezas: number;
  pesoTotalKg: string | null;
  detalle: string | null;
  claveDeCaptura: string;
}

export interface DatosDeMuertes {
  fecha: string;
  categoria: string | null;
  muertes: number;
  descartes: number;
  causa: CausaDeBaja | null;
  detalleDeCausa: string | null;
  claveDeCaptura: string;
}

export interface DatosDePaso {
  loteDestinoId: string;
  fecha: string;
  categoria: string;
  categoriaDestino: string | null;
  cabezas: number;
  claveDeCaptura: string;
}

export type DatosDeAplicacionDeLote = Omit<DatosDeAplicacion, 'animalId' | 'jornadaId'> & {
  cabezas: number;
  /** Solo en lotes de aves. */
  diasDeRetiroDeHuevos?: number;
};

const lote = (id: string) => `/ganaderia/lotes/${id}`;

export class ApiCabezas {
  constructor(private readonly http: ClienteHttp) {}

  libro(loteId: string) {
    return this.http.obtener<LibroDeLote>(`${lote(loteId)}/movimientos`);
  }

  entrada(loteId: string, datos: DatosDeEntrada) {
    return this.http.crear<LibroDeLote>(`${lote(loteId)}/entradas`, datos);
  }

  muertes(loteId: string, datos: DatosDeMuertes) {
    return this.http.crear<LibroDeLote>(`${lote(loteId)}/muertes`, datos);
  }

  paso(loteId: string, datos: DatosDePaso) {
    return this.http.crear<LibroDeLote>(`${lote(loteId)}/pasos`, datos);
  }

  anular(movimientoId: string, motivo: string) {
    return this.http.crear<LibroDeLote>(`/ganaderia/movimientos-de-lote/${movimientoId}/anulacion`, { motivo });
  }

  aplicar(loteId: string, datos: DatosDeAplicacionDeLote) {
    return this.http.crear<AplicacionRegistrada>(`${lote(loteId)}/aplicaciones`, datos);
  }
}

export const apiCabezas = new ApiCabezas(clienteHttp);
