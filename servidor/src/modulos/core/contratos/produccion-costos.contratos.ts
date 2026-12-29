import type {} from '../eventos/bus-eventos.js';
import type { PoliticaDelCostoEnEvento } from './inventarios-costos.contratos.js';
import type { RepartoDeAjusteDeCosto } from './inventarios-produccion.contratos.js';

/**
 * De dónde sale una diferencia de costo de lo que un lote consumió: `inventario`, cambió el costo propio de la salida y
 * todavía no está en la variación; `variacion`, un flete, una rebaja o un ajuste que Inventarios ya llevó a ella.
 */
export type ContrapartidaDeDiferencia = 'inventario' | 'variacion';

export interface RenglonDeCostoDeProduccion {
  diferenciaId: string;
  movimientoId: string;
  articuloId: string;
  tipoDeInventario: string;
  /** El primer día abierto desde el hecho que cambió el costo. */
  fecha: string;
  /** Con signo: positivo, el ingrediente resultó más caro. */
  diferenciaCentavos: number;
  contrapartida: ContrapartidaDeDiferencia;
  documentoDeCostoId: string | null;
}

/** Cambió el costo de lo que consumió un lote: un evento por lote. */
export interface DatosDeInsumosDeLoteRecalculados {
  empresaId: string;
  ordenId: string;
  fecha: string;
  renglones: RenglonDeCostoDeProduccion[];
}

/** Se puso al día el costo de un lote: a qué fue lo que se sumó (o restó) a lo producido, contra su variación. */
export interface DatosDeCostosActualizados extends PoliticaDelCostoEnEvento {
  empresaId: string;
  actualizacionId: string;
  ordenId: string;
  numero: number;
  fecha: string;
  diferenciaCentavos: number;
  entradas: RepartoDeAjusteDeCosto[];
}

export interface DatosDeActualizacionAnulada {
  empresaId: string;
  actualizacionId: string;
  ordenId: string;
  /** La de la actualización que se deshace. */
  fecha: string;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'produccion.insumos_recalculados': DatosDeInsumosDeLoteRecalculados;
    'produccion.costos_actualizados': DatosDeCostosActualizados;
    'produccion.actualizacion_anulada': DatosDeActualizacionAnulada;
  }
}
