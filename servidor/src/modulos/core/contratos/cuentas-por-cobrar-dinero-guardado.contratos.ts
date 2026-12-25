import type { FormaDeAnulacion } from './bancos.contratos.js';

/**
 * Eventos del dinero cobrado sin caja (CXC-DG-C, `diseno-dinero-guardado-salidas-y-conteo.md` §12 y §19): lo que se
 * deposita y lo que sale. Se publican dentro de la transacción de su operación y llevan todo lo que usa la partida:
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
  destino: 'banco' | 'gasto' | 'dueno' | 'planilla' | 'otro';
  efectivoCentavos: number;
  /** Solo en `gasto`: su cuenta sale del concepto, y sin comprobante puede no ser deducible. */
  conceptoId: string | null;
  conceptoNombre: string | null;
  tipoDeComprobante: 'recibo' | 'otro' | 'ninguno' | null;
  numeroDeComprobante: string | null;
  /** Solo en `planilla`: exactamente uno de los dos. */
  pagoDePlanillaId: string | null;
  anticipoDePlanillaId: string | null;
  /** Solo en `banco` (empresa sin el módulo Bancos). */
  banco: string | null;
  cuenta: string | null;
  boleta: string | null;
}

export interface SalidaDeValoresAnuladaEnEvento extends SalidaDeValoresEnEvento {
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
  }
}

export {};
