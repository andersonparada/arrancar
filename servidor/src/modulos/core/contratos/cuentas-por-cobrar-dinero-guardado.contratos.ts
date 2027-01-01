import type { FormaDeAnulacion } from './bancos.contratos.js';

/**
 * Eventos del dinero cobrado sin caja (CXC-DG-C, `diseno-dinero-guardado-salidas-y-conteo.md` §12 y §19): lo que se
 * deposita, lo que sale y los ajustes de sus conteos. Se publican dentro de la transacción de su operación y llevan todo lo que usa la partida:
 * un evento guardado no se completa después. El dinero va en centavos enteros (quetzales).
 */
export interface DepositoDeEfectivoEnEvento {
  empresaId: string;
  depositoId: string;
  /** La fecha del depósito. */
  fecha: string;
  cuentaBancariaId: string;
  /** La nota de crédito de Bancos: Bancos no publica los movimientos que nacen en otro módulo. */
  movimientoId: string;
  /** Lo que sale del dinero guardado: recibos más lo sin recibo. */
  totalCentavos: number;
  /** Lo que entró al banco: `total - faltante + sobrante`. */
  montoDepositadoCentavos: number;
  faltanteCentavos: number;
  sobranteCentavos: number;
  /** El faltante que nace al depositar no pregunta destino: es pérdida. Nulo sin faltante. */
  destinoDelFaltante: 'perdida' | null;
  montoSinReciboCentavos: number;
  cobroIds: string[];
  /** La boleta. */
  referencia: string | null;
  /** El depósito que este corrige (ese publica además su anulación). */
  reemplazaAId: string | null;
}

export interface DepositoDeEfectivoAnuladoEnEvento extends DepositoDeEfectivoEnEvento {
  /** El día en que el dinero vuelve a estar guardado: la del inverso de Bancos, o la del depósito si no lo llevó. */
  fechaDeAnulacion: string;
  anulacionEnBancos: FormaDeAnulacion;
}

export interface SalidaDeValoresEnEvento {
  empresaId: string;
  salidaId: string;
  anioDeNumero: number;
  numero: number;
  fecha: string;
  destino: 'banco' | 'gasto' | 'dueno' | 'planilla' | 'proveedor' | 'compra' | 'otro';
  efectivoCentavos: number;
  /** Solo en `gasto`: su cuenta sale del concepto, y sin comprobante puede no ser deducible. */
  conceptoId: string | null;
  conceptoNombre: string | null;
  tipoDeComprobante: 'recibo' | 'otro' | 'ninguno' | null;
  numeroDeComprobante: string | null;
  /** Solo en `planilla`: exactamente uno de los dos. */
  pagoDePlanillaId: string | null;
  anticipoDePlanillaId: string | null;
  /** Solo en `proveedor`. Falta en los eventos guardados antes de ese destino. */
  pagoDeProveedorId?: string | null;
  /** Solo en `compra`. Falta en los eventos guardados antes de ese destino. */
  pagoDeCompraId?: string | null;
  /** Solo en `banco` (empresa sin el módulo Bancos). */
  banco: string | null;
  cuenta: string | null;
  boleta: string | null;
}

export interface SalidaDeValoresAnuladaEnEvento extends SalidaDeValoresEnEvento {
  fechaDeAnulacion: string;
}

/** Lo que el proveedor devolvió en efectivo y vuelve a estar guardado (LC-DP-9). */
export interface EntradaDeValoresEnEvento {
  empresaId: string;
  entradaId: string;
  fecha: string;
  efectivoCentavos: number;
  pagoDeCompraId: string;
}

export interface EntradaDeValoresAnuladaEnEvento extends EntradaDeValoresEnEvento {
  fechaDeAnulacion: string;
}

export interface AjusteDeConteoEnEvento {
  empresaId: string;
  ajusteId: string;
  conteoId: string;
  /** La del conteo. */
  fecha: string;
  /** `dinero_del_dueno` nunca es ingreso; solo `faltante` baja el dinero guardado. */
  tipo: 'faltante' | 'sobrante' | 'saldo_inicial' | 'dinero_del_dueno';
  montoCentavos: number;
  /** Solo en `faltante`. */
  destinoDelFaltante: 'perdida' | null;
}

export interface AjusteDeConteoAnuladoEnEvento extends AjusteDeConteoEnEvento {
  fechaDeAnulacion: string;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** Banco (lo depositado) y Faltantes de caja, contra Dinero guardado (el total) y Sobrantes de caja. */
    'cuentas-por-cobrar.deposito_de_efectivo_registrado': DepositoDeEfectivoEnEvento;
    'cuentas-por-cobrar.deposito_de_efectivo_anulado': DepositoDeEfectivoAnuladoEnEvento;
    /** La cuenta de su destino contra Dinero guardado. */
    'cuentas-por-cobrar.salida_de_valores_registrada': SalidaDeValoresEnEvento;
    'cuentas-por-cobrar.salida_de_valores_anulada': SalidaDeValoresAnuladaEnEvento;
    /** Dinero guardado contra las salidas por clasificar. */
    'cuentas-por-cobrar.entrada_de_valores_registrada': EntradaDeValoresEnEvento;
    'cuentas-por-cobrar.entrada_de_valores_anulada': EntradaDeValoresAnuladaEnEvento;
    /** La cuenta de su tipo contra Dinero guardado. */
    'cuentas-por-cobrar.ajuste_de_conteo_registrado': AjusteDeConteoEnEvento;
    'cuentas-por-cobrar.ajuste_de_conteo_anulado': AjusteDeConteoAnuladoEnEvento;
  }
}

export {};
