import type { FormaDeAnulacion } from './bancos.contratos.js';

/**
 * Los siete eventos de movimientos de Bancos para Contabilidad (`docs/modulos/diseno-contabilidad.md` §4.3). Solo se
 * publican los movimientos **sin origen** (los que tienen `modulo_de_origen` los contabiliza su módulo) y nunca los de
 * la carga inicial ni el saldo inicial (los da la pregunta de saldos). Se publican dentro de la transacción del hecho.
 * El dinero va en centavos enteros.
 */

/** Cómo se clasifica una parte del movimiento; las partes suman el monto. */
export interface ConceptoEnElEvento {
  conceptoId: string;
  /** Cómo se llamaba al armar el evento, para la glosa; los eventos viejos no lo traen. */
  nombre?: string;
  /** Solo los conceptos de sistema la tienen. */
  claveDeSistema: string | null;
  actividadDeFlujo: 'operacion' | 'inversion' | 'financiamiento' | 'ninguna';
  /** El concepto admite factura (comisiones): con FEL la factura del banco entra por el Libro de compras (CT-P15). */
  admiteFactura: boolean;
  montoCentavos: number;
}

/** Lo que dice el evento de un movimiento. `montoCentavos` es lo que movió el banco (en intereses, el neto). */
export interface DatosDeMovimientoEnElEvento {
  empresaId: string;
  movimientoId: string;
  cuentaBancariaId: string;
  tipo: 'credito' | 'debito' | 'cheque';
  fecha: string;
  montoCentavos: number;
  conceptos: ConceptoEnElEvento[];
  /** Nota de débito marcada para Cuentas por pagar (concepto «Pago a proveedores» sin aplicar). */
  marcadoParaCuentasPorPagar: boolean;
  /** Solo en notas con un concepto de intereses; el `montoCentavos` es el neto. */
  interesBrutoCentavos: number | null;
  isrRetenidoCentavos: number | null;
  beneficiario: string | null;
  /** El número de la nota o el del cheque; nulo en las notas de una transferencia. */
  numero: number | null;
  chequeId: string | null;
  transferenciaId: string | null;
  /** De quién es el dinero (CT-TER-B); ausente o nulo, no se dijo. */
  terceroId?: string | null;
}

/** Nota de crédito o débito o cheque sin origen. */
export type DatosDeMovimientoRegistrado = DatosDeMovimientoEnElEvento;

/** Una de las dos cuentas de una transferencia con su nota y su concepto. */
export interface PataDeTransferenciaEnElEvento {
  cuentaBancariaId: string;
  movimientoId: string;
  concepto: ConceptoEnElEvento;
}

export interface DatosDeTransferenciaRegistrada {
  empresaId: string;
  transferenciaId: string;
  numero: number | null;
  fecha: string;
  montoCentavos: number;
  origen: PataDeTransferenciaEnElEvento;
  destino: PataDeTransferenciaEnElEvento;
}

export interface DatosDeMovimientoAnulado {
  empresaId: string;
  movimientoId: string;
  cuentaBancariaId: string;
  forma: FormaDeAnulacion;
  /** La fecha del inverso o, sin inverso, la de la anulación (hoy en la zona de la empresa). */
  fecha: string;
  fechaOriginal: string;
  montoCentavos: number;
  /** Solo con inverso. */
  inversoId: string | null;
  motivo: string;
}

export interface DatosDeTransferenciaAnulada {
  empresaId: string;
  transferenciaId: string;
  forma: FormaDeAnulacion;
  fecha: string;
  fechaOriginal: string;
  montoCentavos: number;
  cuentaOrigenId: string;
  cuentaDestinoId: string;
  movimientoOrigenId: string;
  movimientoDestinoId: string;
  inversoOrigenId: string | null;
  inversoDestinoId: string | null;
  motivo: string;
}

/**
 * Se anuló en Bancos un cheque posfechado de la carga inicial que no es de ningún módulo (nunca se ligó a un pago o ya se
 * desligó). No publica los demás eventos de movimientos porque es de la carga, pero la contabilidad puede tener el banco
 * rebajado por él.
 */
export interface DatosDeChequePosfechadoAnulado {
  empresaId: string;
  movimientoId: string;
  cuentaBancariaId: string;
  forma: FormaDeAnulacion;
  /** La fecha del inverso o, sin inverso, la de la anulación. */
  fecha: string;
  /** La del cheque. */
  fechaOriginal: string;
  montoCentavos: number;
}

/** Por qué desapareció el movimiento: se eliminó una nota limpia, se blanqueó un cheque o se eliminó su transferencia. */
export type CausaDeEliminacion = 'eliminacion' | 'cheque_blanqueado' | 'transferencia_eliminada';

export interface DatosDeMovimientoEliminado {
  empresaId: string;
  movimientoId: string;
  cuentaBancariaId: string;
  fechaOriginal: string;
  montoCentavos: number;
  causa: CausaDeEliminacion;
  transferenciaId: string | null;
  motivo: string;
}

export interface DatosDeMovimientoCorregido {
  empresaId: string;
  movimientoId: string;
  antes: DatosDeMovimientoEnElEvento;
  despues: DatosDeMovimientoEnElEvento;
}

export interface DatosDeMovimientoReclasificado {
  empresaId: string;
  movimientoId: string;
  cuentaBancariaId: string;
  /** Sin ella no se sabe de qué lado de la cuenta bancaria está el concepto (crédito: haber; débito y cheque: debe). */
  tipo: 'credito' | 'debito' | 'cheque';
  /** Hoy en la zona de la empresa: la fecha contable del cambio. */
  fecha: string;
  fechaOriginal: string;
  montoCentavos: number;
  conceptosAntes: ConceptoEnElEvento[];
  conceptosDespues: ConceptoEnElEvento[];
  /** La nota estaba (y queda) marcada para Cuentas por pagar: su concepto va a `pagos_por_aplicar`, no a un gasto. */
  marcadoAntes: boolean;
  marcadoDespues: boolean;
  /** El movimiento ya fue revertido (tiene inverso): su partida y su reversa se compensan, no hay qué reclasificar. */
  revertido: boolean;
  /** De quién era y de quién queda (CT-TER-B); ausentes o nulos, no se dijo. */
  terceroAntes?: string | null;
  terceroDespues?: string | null;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'bancos.movimiento_registrado': DatosDeMovimientoRegistrado;
    'bancos.transferencia_registrada': DatosDeTransferenciaRegistrada;
    'bancos.movimiento_anulado': DatosDeMovimientoAnulado;
    'bancos.transferencia_anulada': DatosDeTransferenciaAnulada;
    'bancos.movimiento_eliminado': DatosDeMovimientoEliminado;
    'bancos.movimiento_corregido': DatosDeMovimientoCorregido;
    'bancos.movimiento_reclasificado': DatosDeMovimientoReclasificado;
    'bancos.cheque_posfechado_anulado': DatosDeChequePosfechadoAnulado;
  }
}
