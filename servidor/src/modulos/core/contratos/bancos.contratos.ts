/**
 * Órdenes y avisos de `bancos` (ver `mediador.contratos.ts`; diseño en `docs/modulos/diseno-cp4-pagos.md` §6.1).
 * Cuentas por pagar (y los módulos de destino que vengan) llaman las órdenes desde sus pantallas; Bancos las atiende
 * con los mismos casos de uso que su propia pantalla, sin pedir su propio permiso. El aviso es de Bancos: corre dentro
 * de su transacción y quien lo escucha revierte lo suyo o lanza su error (se deshace todo). El dinero viaja en centavos
 * enteros.
 */

import type { ClaveDeConceptoDePlanilla } from './bancos-conceptos-de-planilla.contratos.js';

/** El documento de otro módulo que originó un movimiento (sin llave foránea: vive en otro esquema). */
export interface OrigenDeMovimientoContrato {
  modulo: string;
  documentoId: string;
  /** El movimiento es el retiro de efectivo del módulo: el flujo avisa que sus pagos salen en la fecha del retiro. */
  esRetiroDeEfectivo?: boolean;
}

/** Conceptos de sistema que un módulo puede fijar por clave; Bancos los busca en el catálogo de la empresa. */
export type ClaveDeConceptoDeSistema =
  | 'pago_a_proveedor'
  | 'pago_a_proveedor_de_activo'
  | 'reintegro_de_proveedor'
  | 'reintegro_de_proveedor_de_activo'
  | 'efectivo_para_pagos'
  | 'devolucion_de_efectivo_para_pagos'
  | 'faltante_de_efectivo'
  | 'cheque_rechazado'
  | 'fondo_de_caja_chica'
  | 'devolucion_de_fondo_de_caja_chica'
  | 'reintegro_de_caja_chica'
  | 'reintegro_de_caja_chica_de_activo'
  | 'anticipo_por_liquidar'
  | 'gasto_de_anticipo'
  | 'gasto_de_anticipo_de_activo'
  | 'anticipo_no_liquidado'
  | 'devolucion_de_anticipo'
  | 'cobro_a_cliente'
  | 'cobro_a_cliente_de_activo'
  | 'devolucion_a_cliente'
  | 'deposito_de_efectivo_cobrado'
  | ClaveDeConceptoDePlanilla;

/** Una parte del movimiento clasificada con un concepto de sistema; las partes suman el monto. */
export interface LineaDeConcepto {
  claveDeSistema: ClaveDeConceptoDeSistema;
  montoCentavos: number;
}

/** Un aviso que no bloquea, para mostrar antes de confirmar. */
export interface AvisoDeBancos {
  codigo: string;
  mensaje: string;
}

/** Una chequera activa con su siguiente cheque disponible (nulo si ya no le quedan). */
export interface ChequeraParaPagar {
  chequeraId: string;
  serie: string | null;
  siguienteChequeId: string | null;
  siguienteNumero: number | null;
}

/** Una cuenta activa con su saldo a la fecha pedida y sus chequeras activas. */
export interface CuentaParaPagar {
  cuentaBancariaId: string;
  nombre: string;
  bancoNombre: string | null;
  numero: string;
  /** La moneda de la cuenta; `saldoCentavos` va en ella. */
  moneda: string;
  saldoCentavos: number;
  /** Solo las cuentas de depósito traen chequeras; una tarjeta de crédito se ofrece solo si se pidió (`conTarjetas`). */
  tipo: 'monetaria' | 'ahorro' | 'tarjeta_de_credito';
  /** Solo en una tarjeta: el límite de crédito (si lo tiene) y lo que se debe a la fecha; nulos en las demás. */
  limiteDeCreditoCentavos: number | null;
  saldoPorPagarCentavos: number | null;
  chequeras: ChequeraParaPagar[];
}

export interface MediosDePago {
  cuentas: CuentaParaPagar[];
}

/**
 * Lo que una orden de movimiento declara de la moneda (diseño de Multimoneda §7.2 punto 6 y §9.1). `monedaEsperada` es la
 * moneda de la cuenta que espera quien la pide (por omisión, `GTQ`: una cuenta en otra moneda se rechaza con
 * `moneda_de_la_cuenta_distinta`). En una cuenta extranjera, `tipoDeCambio` (texto) y/o `montoEnQuetzalesCentavos` son lo
 * acordado con el banco (un pago cruzado); sin ellos, Bancos usa la referencia del día. En una cuenta en quetzales se
 * ignoran.
 */
export interface MonedaDeLaOrden {
  monedaEsperada?: string;
  tipoDeCambio?: string;
  montoEnQuetzalesCentavos?: number;
  /** El usuario confirmó usar el tipo anterior si Banguat no publicó el de la fecha. */
  confirmarTipoAnterior?: boolean;
}

/** La moneda con que quedó el movimiento: la de la cuenta, el tipo usado y lo que vale en quetzales. */
export interface MonedaDelMovimiento {
  moneda: string;
  tipoDeCambio: string;
  montoEnQuetzalesCentavos: number;
}

/** Cómo se anuló un movimiento: a la antigua (sin inverso) o con su movimiento inverso. */
export type FormaDeAnulacion = 'sin_inverso' | 'con_inverso';

/** Qué se va a hacer con un movimiento que tiene origen en otro módulo o está marcado para Cuentas por pagar. */
export type CambioDeMovimiento = 'anular' | 'eliminar' | 'blanquear' | 'corregir' | 'reclasificar' | 'desmarcar';

/** Qué partida de la carga inicial se anuló; el posfechado no es partida de apertura. */
export type ParteDeAperturaAnulada =
  'cheque_en_circulacion' | 'deposito_en_transito' | 'debito_en_transito' | 'compra_en_cuotas' | 'error_del_banco';

/**
 * Una partida de la carga inicial quedó anulada con su inverso (la fecha del inverso es posterior al corte). Sirve a
 * Contabilidad (la partida), a la bandeja de Cuentas por pagar y para avisar. El dinero va en centavos enteros;
 * `pagador` solo viene en el depósito en tránsito (quién debe ese dinero) y `numeroDeCheque` solo en el cheque.
 */
export interface DatosDePartidaDeAperturaAnulada {
  empresaId: string;
  cuentaBancariaId: string;
  movimientoId: string;
  inversoId: string;
  parte: ParteDeAperturaAnulada;
  fecha: string;
  montoCentavos: number;
  beneficiario: string | null;
  numeroDeCheque: number | null;
  pagador: string | null;
  motivo: string;
}

/** Eventos de después de confirmar, para Contabilidad y quien quiera escucharlos. */
declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'bancos.partida_de_apertura_anulada': DatosDePartidaDeAperturaAnulada;
  }
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /**
     * Cuentas activas, chequeras activas con su siguiente cheque disponible y saldo de cada cuenta, para la ventana de pago.
     * Las tarjetas de crédito solo salen con `conTarjetas` (pagar con tarjeta en Cuentas por pagar).
     */
    'bancos.medios_de_pago': { datos: { fecha: string; conTarjetas?: boolean }; respuesta: MediosDePago };
    /** Emite el siguiente cheque disponible (o el indicado) de la chequera, con origen y conceptos fijos. */
    'bancos.emitir_cheque_de_origen': {
      datos: {
        origen: OrigenDeMovimientoContrato;
        chequeraId: string;
        chequeId?: string;
        fecha: string;
        montoCentavos: number;
        beneficiario: string;
        noNegociable: boolean;
        /** «PARA ABONO EN CUENTA» (art. 521); por omisión, no. */
        paraAbonoEnCuenta?: boolean;
        conceptos: LineaDeConcepto[];
        referencia?: string;
        observaciones?: string;
      } & MonedaDeLaOrden;
      respuesta: {
        movimientoId: string;
        chequeId: string;
        numeroDeCheque: number;
        cuentaBancariaId: string;
        avisos: AvisoDeBancos[];
      } & MonedaDelMovimiento;
    };
    /** Registra una nota de débito (pago por transferencia o débito) o de crédito (reintegro), con origen y conceptos fijos. */
    'bancos.registrar_nota_de_origen': {
      datos: {
        origen: OrigenDeMovimientoContrato;
        cuentaBancariaId: string;
        tipo: 'debito' | 'credito';
        fecha: string;
        montoCentavos: number;
        beneficiario: string;
        conceptos: LineaDeConcepto[];
        referencia?: string;
        observaciones?: string;
      } & MonedaDeLaOrden;
      respuesta: {
        movimientoId: string;
        numero: number;
        anioDeNumero: number;
        avisos: AvisoDeBancos[];
      } & MonedaDelMovimiento;
    };
    /** Anula un movimiento que creó el módulo que lo pide (cheque a la antigua o con inverso, nota con inverso); no le devuelve el aviso. */
    'bancos.anular_movimiento_de_origen': {
      datos: { origen: OrigenDeMovimientoContrato; movimientoId: string; motivo: string; fecha?: string };
      respuesta: { forma: FormaDeAnulacion; inversoId: string | null };
    };
    /**
     * Fija (reemplaza) el reparto por concepto de un movimiento con origen del módulo que lo pide o de una nota marcada
     * para Cuentas por pagar. Solo clasifica el flujo: el monto, la fecha y la conciliación no cambian. Idempotente.
     */
    'bancos.fijar_desglose_de_conceptos': {
      datos: { movimientoId: string; origen: OrigenDeMovimientoContrato | null; conceptos: LineaDeConcepto[] };
      respuesta: { conDesglose: boolean };
    };
    /**
     * Liga el posfechado de la carga inicial (sin origen, vigente) al pago del módulo que lo pide: pone su origen, su
     * concepto por clave y el reparto si hay dos líneas. El monto debe ser el del cheque. No cambia monto, fecha,
     * número, conciliación ni impresión; el movimiento ya no se corrige, elimina ni blanquea en Bancos. Los avisos
     * (beneficiario distinto, cobrado pronto) no bloquean.
     */
    'bancos.ligar_cheque_de_apertura': {
      datos: {
        origen: OrigenDeMovimientoContrato;
        movimientoId: string;
        montoCentavos: number;
        beneficiarioEsperado: string;
        conceptos: LineaDeConcepto[];
      };
      respuesta: { numeroDeCheque: number; fecha: string; cuentaBancariaId: string; avisos: AvisoDeBancos[] };
    };
    /**
     * Quita el origen y el reparto del posfechado que ligó el módulo que lo pide y lo deja «Sin clasificar»: el cheque
     * sigue vigente y se puede ligar de nuevo.
     */
    'bancos.desligar_cheque_de_apertura': {
      datos: { origen: OrigenDeMovimientoContrato; movimientoId: string; motivo: string };
      respuesta: { conceptoId: string };
    };
    /**
     * Liga el movimiento con que se pagó, después del corte, la factura de un cheque de apertura anulado (bandeja de
     * Cuentas por pagar, causa «ya pagada»): pone su origen y el concepto `pago_a_proveedor`. Debe ser un débito vigente
     * (cheque o nota), sin origen, fuera de la carga inicial y de fecha posterior al corte. Un monto distinto del
     * esperado no bloquea: devuelve un aviso.
     */
    'bancos.ligar_pago_sustituto_de_apertura': {
      datos: { origen: OrigenDeMovimientoContrato; movimientoId: string; montoEsperadoCentavos: number };
      respuesta: { fecha: string; montoCentavos: number; cuentaBancariaId: string; avisos: AvisoDeBancos[] };
    };
    /**
     * Pone el origen del módulo que lo pide a una nota de crédito suelta y vigente (sin origen, transferencia ni saldo
     * inicial): desde ahí no se anula, corrige ni elimina en Bancos sin que ese módulo lo revise. Es el depósito de caja
     * que confirma con una nota que ya existía. No cambia concepto, monto, fecha ni conciliación.
     */
    'bancos.ligar_nota_de_credito_al_origen': {
      datos: { origen: OrigenDeMovimientoContrato; movimientoId: string };
      respuesta: { cuentaBancariaId: string };
    };
    /** Quita el origen del pago sustituto que ligó el módulo que lo pide y lo deja «Sin clasificar». */
    'bancos.desligar_pago_sustituto_de_apertura': {
      datos: { origen: OrigenDeMovimientoContrato; movimientoId: string; motivo: string };
      respuesta: { conceptoId: string };
    };
    /**
     * Si un pago que otro módulo va a registrar pasaría por la aprobación de Bancos (`bancos.aprobaciones.*`) y de
     * cuántas personas. Usa el mismo evaluador que la pantalla (variables y acumulado por beneficiario); el concepto de
     * una orden siempre pide aprobación. No crea nada. `cuentaBancariaId` es opcional porque un cheque se pide por su
     * chequera y el evaluador no mira la cuenta; `excluirMovimientoId` es la nota ya registrada que no se suma a sí misma.
     */
    'bancos.evaluar_aprobacion': {
      datos: {
        tipo: 'cheque' | 'nota_de_debito';
        cuentaBancariaId?: string;
        beneficiario: string;
        montoCentavos: number;
        /**
         * Lo que vale el monto en quetzales, si quien pregunta ya lo conoce (el umbral de aprobación es en quetzales). Sin él,
         * Bancos lo convierte con la moneda de `cuentaBancariaId` al tipo de la fecha; sin cuenta, el monto se toma en quetzales.
         */
        montoEnQuetzalesCentavos?: number;
        fecha: string;
        excluirMovimientoId?: string;
      };
      respuesta: { aplica: boolean; aprobadores: 0 | 1 | 2 };
    };
    /**
     * Si la empresa lleva aprobación para ese medio (aunque un pago concreto no llegue al nivel) y si suma lo pagado
     * al mismo beneficiario (`acumular_por`). No crea nada.
     */
    'bancos.control_de_aprobacion': {
      datos: { tipo: 'cheque' | 'nota_de_debito' };
      respuesta: { encendida: boolean; acumula: boolean };
    };
  }
  interface AvisosEntreModulos {
    /**
     * Antes de cambiar un movimiento que tiene origen en otro módulo o que está marcado para Cuentas por pagar: el
     * módulo revisa sus reglas y revierte lo suyo (anular) o lanza su error (se deshace todo). Idempotente.
     */
    'bancos.movimiento_por_cambiar': {
      movimientoId: string;
      moduloDeOrigen: string | null;
      documentoDeOrigenId: string | null;
      cambio: CambioDeMovimiento;
      /** Solo en `anular`. */
      formaDeAnulacion: FormaDeAnulacion | null;
      motivo: string | null;
      fecha: string | null;
    };
  }
}

export {};
