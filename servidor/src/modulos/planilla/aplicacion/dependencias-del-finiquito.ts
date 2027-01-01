import type { ReciboAnterior } from '../dominio/calculo/finiquito/descuentos-ya-tomados.js';
import type { AsuetoDeComisionDelFiniquito } from './asueto-de-comision-del-finiquito.js';
import type { ComplementosDelFiniquito } from './complementos-del-finiquito.js';
import type { LectorDeConceptosDeCalculo } from './puertos/puertos-de-calculo.js';
import type {
  LectorDeHistorialDeFiniquito,
  LectorDeRelacionesPorLiquidar,
  PoliticasDeFiniquito,
} from './puertos/puertos-de-finiquito.js';
import type { FuentesDelPiso } from './pisos-del-finiquito.js';
import type { ArmadorDeDescuentosDelFiniquito } from './armador-de-descuentos-del-finiquito.js';
import type { PoliticasDeDescuentosDelFiniquito } from './puertos/puertos-de-descuentos-del-finiquito.js';
import type { RepositorioDeDatosPatronales } from './puertos/repositorio-de-datos-patronales.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';

/** El recibo de finiquito que se vuelve a medir, con los otros de la persona en la planilla. */
export interface ReciboDelFiniquitoPorRecalcular {
  relacionId: string;
  calculadaEn: Date | null;
  anteriores: readonly ReciboAnterior[];
  /** Las relaciones de los recibos que van después de este. */
  posteriores: readonly string[];
}

export interface DependenciasDelCalculadorDeFiniquito extends FuentesDelPiso {
  relaciones: LectorDeRelacionesPorLiquidar;
  historial: LectorDeHistorialDeFiniquito;
  conceptos: LectorDeConceptosDeCalculo;
  politicas: PoliticasDeFiniquito;
  datosPatronales: Pick<RepositorioDeDatosPatronales, 'obtener'>;
  /** Mide los descuentos programados de cada persona (PL-8f). */
  descuentos: ArmadorDeDescuentosDelFiniquito;
  politicasDeDescuentos: PoliticasDeDescuentosDelFiniquito;
  /** El día del cálculo: un embargo notificado hasta ese día se retiene en el finiquito. */
  reloj: Reloj;
  /** El asueto de las comisiones anotadas en el finiquito (PL-COM-d). */
  asuetoDeComision: Pick<AsuetoDeComisionDelFiniquito, 'agregar'>;
  /** Los complementos de vacaciones que ninguna planilla pagó (PL-COM-e). */
  complementos: Pick<ComplementosDelFiniquito, 'agregar'>;
}
