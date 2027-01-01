import type {} from '../eventos/bus-eventos.js';
import type { PoliticaDelCostoEnEvento } from './inventarios-costos.contratos.js';
import type { RepartoDeAjusteDeCosto } from './inventarios-produccion.contratos.js';

/** Lo de cada entrada cuyo valor o cantidad cambió: además del reparto, el costo fijo de lo que entró o salió. */
export interface RepartoDeCorreccion extends RepartoDeAjusteDeCosto {
  /** Con signo: positivo si entró a la bodega, negativo si salió; cero si solo cambió de costo. */
  costoDeLaCantidadCentavos: number;
}

/** Se aprobó una corrección de peso: a qué fue el cambio de costo. La suma de todo es cero. */
export interface DatosDePesoCorregido extends PoliticaDelCostoEnEvento {
  empresaId: string;
  correccionId: string;
  ordenId: string;
  numero: number;
  /** La del documento del kardex. */
  fecha: string;
  entradas: RepartoDeCorreccion[];
}

export interface DatosDeCorreccionDePesoAnulada {
  empresaId: string;
  correccionId: string;
  ordenId: string;
  /** La de la corrección que se deshace. */
  fecha: string;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'produccion.correccion_de_peso_aprobada': DatosDePesoCorregido;
    'produccion.correccion_de_peso_anulada': DatosDeCorreccionDePesoAnulada;
  }
}
