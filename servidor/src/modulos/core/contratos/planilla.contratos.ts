/**
 * Eventos de `planilla` (ver `mediador.contratos.ts`; diseño en `docs/modulos/diseno-planilla.md` §9.2). Se publican dentro
 * de la transacción de quien aprueba o anula. El dinero va en centavos enteros y los datos son agregados por concepto y
 * destino: el tercero de la persona solo viaja donde el auxiliar lo necesita (neto, provisiones y lo que las cancela, C2) y
 * solo si la configuración de `planilla.contabilidad` lo pide. Los escucha Contabilidad (PL-CT).
 */

import type { ReservaDeLecturaEnLinea } from './contabilidad.contratos.js';
import type { ClaseDeDescuentoEnElEvento } from './planilla-descuentos.contratos.js';
import type {
  DatosDeLaCondonacionAnuladaEnElEvento,
  DatosDeLaCondonacionEnElEvento,
  DatosDeLaDeudaAnuladaEnElEvento,
  DatosDeLaDeudaPorDanosEnElEvento,
  DatosDelAbonoEnElEvento,
  DatosDelReintegroEnElEvento,
} from './planilla-descuentos.contratos.js';

/** Una línea agregada de la planilla por concepto, destino y localidad del costo. */
export interface LineaDeEventoDePlanilla {
  conceptoId: string;
  tipo: 'ingreso' | 'descuento' | 'aporte_patronal' | 'provision';
  naturaleza: string;
  destino: 'administracion' | 'ventas' | 'produccion';
  localidadId: string;
  moduloDeRubro: 'cultivos' | 'ganaderia' | null;
  montoCentavos: number;
  /** Solo en las líneas de provisión y de lo que cancela una provisión, y solo con el detalle por trabajador. */
  trabajadorId: string | null;
  /** La relación laboral: la llave de la provisión (A6); con las mismas condiciones que `trabajadorId`. */
  relacionId: string | null;
  /** El tercero del trabajador, para el auxiliar por persona: provisiones, lo que las cancela y los anticipos. */
  terceroId: string | null;
  /** Si la persona cotizaba al IGSS: sin planilla del IGSS el sueldo no se deduce (LAT art. 23 f; A10). */
  cotizaIgss: boolean;
  /** Solo en lo que cancela una provisión (C2): lo que carga la provisión y lo que va al gasto; suman `montoCentavos`. */
  contraProvisionCentavos: number;
  excesoCentavos: number;
  /**
   * La clase del descuento de origen, solo en el reintegro y en la condonación aplicada: Contabilidad usa el mismo rol que
   * cargó la deuda o acreditó el descuento (E1 y E2). Nula en las demás líneas.
   */
  claseDeDescuento: ClaseDeDescuentoEnElEvento | null;
  /** Quien recibe lo retenido (embargo, préstamo, sindicato) o lo reintegrado de ello; nulo si no se conoce (A4). */
  beneficiarioTerceroId: string | null;
  /** Solo en las retenciones de un embargo: «Retención judicial». El número de expediente nunca sale de Planilla (P-14). */
  descripcion: string | null;
  /**
   * Solo en las retenciones de un embargo: Contabilidad oculta el beneficiario a quien no tenga el permiso y muestra la
   * referencia, que es fija por orden (CT arts. 96 y 97; Ley PINA).
   */
  reserva: ReservaDeLecturaEnLinea | null;
}

/** Lo que se le debe a una persona (o a todas, sin detalle): el neto de los recibos, que Contabilidad acredita en sueldos por pagar. */
export interface NetoDeEventoDePlanilla {
  terceroId: string | null;
  netoCentavos: number;
}

/** Lo que el finiquito libera de una provisión de una relación terminada (P-33), con el destino de su costo. */
export interface LiberacionEnElEvento {
  conceptoId: string;
  tipo: 'aguinaldo' | 'bono_14' | 'vacaciones' | 'indemnizacion';
  destino: 'administracion' | 'ventas' | 'produccion';
  localidadId: string;
  moduloDeRubro: 'cultivos' | 'ganaderia' | null;
  terceroId: string | null;
  /** Si la persona cotiza al IGSS: la liberación abona la misma llave de gasto que cargó su devengo (NIIF para las PYMES 10.16). */
  cotizaIgss: boolean;
  montoCentavos: number;
  /** La tarjeta del día de donde salió lo devengado; nula si no vino de una. */
  tarjetaId?: string | null;
}

/** Las decisiones de la empresa que cambian la partida: Planilla las lee y se las da armadas a Contabilidad. */
export interface PoliticasContablesEnElEvento {
  /** Falso: lo pagado va directo al gasto y no se devengan provisiones (se aparta de la NIIF para las PYMES 28). */
  registraProvisiones: boolean;
  /** Verdadero: la ventaja económica se asienta contra `especie_entregada_al_personal`. */
  asientaVentajaEconomica: boolean;
  /** Verdadero: el gasto de quien no cotiza al IGSS lleva la llave `no_deducible`. */
  separaNoDeducibles: boolean;
  /** A dónde va lo liberado cuyo costo era de producción. */
  liberacionEnProduccion: 'recuperacion' | 'por_asignar';
}

/** Los totales de la planilla en centavos. */
export interface TotalesDeEventoDePlanilla {
  devengadoCentavos: number;
  descuentosCentavos: number;
  netoCentavos: number;
  aportesCentavos: number;
  provisionesCentavos: number;
}

/** Una relación que el finiquito liquidó: Contabilidad libera lo que sobre de sus provisiones (P-33). */
export interface RelacionLiquidadaEnElEvento {
  trabajadorId: string;
  relacionId: string;
  causaDeFin: string;
  tipoDeContrato: 'indefinido' | 'plazo_fijo' | 'obra_determinada';
}

/**
 * Cómo anuló Bancos el movimiento: sin inverso, el movimiento «nunca existió» y Contabilidad cancela la partida; con
 * inverso, la reversa con la fecha del inverso; `null` si el dinero no salió por Bancos. Los hechos guardados antes de
 * PL-CHQ no lo traen y se reversan.
 */
export interface ComoLoAnuloBancos {
  anulacionEnBancos: 'sin_inverso' | 'con_inverso' | null;
}

/** La fecha contable de la anulación y cómo anuló Bancos el movimiento. */
export interface AnulacionContable extends ComoLoAnuloBancos {
  fechaDeAnulacion: string;
}

interface DatosDeLaPlanillaEnElEvento {
  empresaId: string;
  planillaId: string;
  numero: number;
  anio: number;
  tipo: 'ordinaria' | 'complementaria' | 'finiquito';
  fechaDeDevengo: string;
  mesDeSeguridadSocial: string;
  lineas: LineaDeEventoDePlanilla[];
  totales: TotalesDeEventoDePlanilla;
  /** Solo con `tipo` `finiquito`: las relaciones liquidadas (vacío en las demás). */
  relacionesLiquidadas: RelacionLiquidadaEnElEvento[];
  /** El neto por tercero, o una sola entrada sin tercero con el detalle agregado. */
  netos: NetoDeEventoDePlanilla[];
  /** Lo liberado de las provisiones al terminar relaciones (finiquito) o al pagar (`sobrante_de_provision`). */
  liberaciones: LiberacionEnElEvento[];
  politicas: PoliticasContablesEnElEvento;
}

/** Un recibo dentro de un pago. */
export interface ReciboDelEventoDePago {
  reciboId: string;
  trabajadorId: string;
  /** El tercero del trabajador; nulo con el detalle agregado de sueldos por pagar. */
  terceroId: string | null;
  montoCentavos: number;
}

/** Un pago de planilla: por banco (`movimientoId`), con efectivo de un retiro (`retiroId`) o sin banco. */
export interface DatosDelPagoEnElEvento {
  empresaId: string;
  pagoId: string;
  numero: number;
  anio: number;
  forma: 'transferencia' | 'cheque' | 'efectivo' | 'efectivo_sin_banco';
  fecha: string;
  movimientoId: string | null;
  /** La cuenta del movimiento de Bancos; nula con efectivo (sale del retiro) y sin banco (A1). */
  cuentaBancariaId: string | null;
  retiroId: string | null;
  montoCentavos: number;
  recibos: ReciboDelEventoDePago[];
}

/** Un retiro de efectivo de planilla: lo retirado, lo devuelto al liquidar y el faltante. */
export interface DatosDelRetiroEnElEvento {
  empresaId: string;
  retiroId: string;
  numero: number;
  anio: number;
  fecha: string;
  movimientoId: string;
  /** La cuenta de donde salió el efectivo (A1). */
  cuentaBancariaId: string;
  montoCentavos: number;
  sobranteCentavos: number;
  faltanteCentavos: number;
  /** A dónde va el faltante; nulo sin faltante (y en la apertura y la anulación). */
  destinoDelFaltante: 'cuenta_por_cobrar_al_custodio' | 'perdida' | null;
  /** El depósito del sobrante y su cuenta, que puede ser otra que la del retiro (A2); nulos sin sobrante. */
  movimientoDeDepositoId: string | null;
  cuentaDeDepositoId: string | null;
  /** El tercero del custodio, obligatorio si el faltante se le cobra (A3). */
  custodioTerceroId: string | null;
}

/**
 * Un anticipo de salario pagado o anulado: nace una cuenta por cobrar al trabajador (`cuentas_por_cobrar_a_empleados`).
 * Un anticipo que llegó por el formulario o Excel (ya entregado, sin Bancos) se informa como `efectivo_sin_banco`, con la
 * fecha de inicio del descuento como fecha de la entrega.
 */
export interface DatosDelAnticipoEnElEvento {
  /** El retiro de efectivo del que salió, con la forma `efectivo_de_retiro`. */
  retiroId?: string;
  empresaId: string;
  descuentoId: string;
  trabajadorId: string;
  /** El tercero del trabajador: el auxiliar de `cuentas_por_cobrar_a_empleados` (A4). */
  terceroId: string;
  /** La fecha de la partida. */
  fecha: string;
  /** Solo al corregir el anticipo de otra persona: cuándo se entregó de verdad (puede ser de un mes ya cerrado). */
  fechaDeEntrega?: string;
  forma: 'transferencia' | 'cheque' | 'efectivo_sin_banco' | 'efectivo_de_retiro';
  movimientoId: string | null;
  /** La cuenta del movimiento de Bancos; nula en efectivo (A1). */
  cuentaBancariaId: string | null;
  montoCentavos: number;
  /** Solo al corregir el anticipo de otra persona: el anticipo anulado por error al que este reemplaza. */
  corrigeDescuentoId?: string;
}

/** El pago de las cuotas del IGSS de un mes (una sola boleta con IRTRA e INTECAP), con lo que cancela por cuota. */
export interface DatosDeLaDeclaracionEnElEvento {
  empresaId: string;
  declaracionId: string;
  /** Primer día del mes declarado. */
  mes: string;
  fecha: string;
  movimientoId: string;
  /** La cuenta de donde salió el pago (A1). */
  cuentaBancariaId: string | null;
  montoCentavos: number;
  laboralCentavos: number;
  patronalCentavos: number;
  irtraCentavos: number;
  intecapCentavos: number;
  /** El ajuste a la cuota mínima que se asentó al presentar: va dentro de lo pagado. */
  ajusteCentavos: number;
  /** Lo que la boleta trajo de menos que las cuotas (dentro de la tolerancia). */
  redondeoAFavorCentavos: number;
}

/** El ajuste a la cuota mínima del IGSS de un mes, a cargo del patrono: por destino y localidad, sin personas. */
export interface DatosDelAjusteMinimoEnElEvento {
  empresaId: string;
  declaracionId: string;
  mes: string;
  /** El último día del mes declarado (devengo). */
  fecha: string;
  partes: { destino: 'administracion' | 'ventas' | 'produccion'; localidadId: string | null; montoCentavos: number }[];
}

/** El pago a la SAT del ISR retenido de un mes. */
export interface DatosDelPagoDeIsrEnElEvento {
  empresaId: string;
  pagoId: string;
  mes: string;
  fecha: string;
  movimientoId: string;
  /** La cuenta de donde salió el pago (A1). */
  cuentaBancariaId: string | null;
  montoCentavos: number;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** Se pagó la declaración del IGSS: cancela `cuotas_de_seguridad_social_por_pagar`. */
    'planilla.declaracion_pagada': DatosDeLaDeclaracionEnElEvento;
    /** Se presentó la declaración con el ajuste a la cuota mínima que dice el portal del IGSS. */
    'planilla.ajuste_minimo_registrado': DatosDelAjusteMinimoEnElEvento;
    /** Se anuló una declaración que tenía ajuste: se reversa su partida. */
    'planilla.ajuste_minimo_anulado': DatosDelAjusteMinimoEnElEvento & { fechaDeAnulacion: string };
    /** Se anuló una declaración pagada: `fechaDeAnulacion` es la fecha contable de la reversa. */
    'planilla.pago_de_declaracion_anulado': DatosDeLaDeclaracionEnElEvento & { fechaDeAnulacion: string };
    /** Se pagó el ISR retenido de un mes: cancela `isr_de_asalariados_por_pagar`. */
    'planilla.isr_retenido_pagado': DatosDelPagoDeIsrEnElEvento;
    'planilla.pago_de_isr_anulado': DatosDelPagoDeIsrEnElEvento & { fechaDeAnulacion: string };
    /** Se pagaron recibos (PL-9): el auxiliar de sueldos por pagar necesita el detalle por trabajador. */
    'planilla.pago_registrado': DatosDelPagoEnElEvento;
    /** Se anuló un pago: `fechaDeAnulacion` es la fecha contable de la reversa. */
    'planilla.pago_anulado': DatosDelPagoEnElEvento & AnulacionContable;
    /**
     * Una persona de un pago en efectivo sin banco no recibió su dinero: sale del pago, el efectivo vuelve a la caja y su
     * sueldo queda por pagar. `recibos` trae solo ese recibo, `montoCentavos` es el suyo y `fecha`, el día en que se
     * deshizo. El resto del pago no cambia.
     */
    'planilla.entrega_de_pago_deshecha': DatosDelPagoEnElEvento;
    'planilla.retiro_abierto': DatosDelRetiroEnElEvento;
    /** Se liquidó el retiro: `sobranteCentavos` se depositó de vuelta y `faltanteCentavos` queda con su motivo. */
    'planilla.retiro_liquidado': DatosDelRetiroEnElEvento;
    'planilla.retiro_anulado': DatosDelRetiroEnElEvento & AnulacionContable;
    /** El trabajador abonó a un anticipo o a una deuda con el patrono (PL-8d). */
    'planilla.abono_registrado': DatosDelAbonoEnElEvento;
    /** Se anuló un abono: `fechaDeAnulacion` es la fecha contable de la reversa. */
    'planilla.abono_anulado': DatosDelAbonoEnElEvento & { fechaDeAnulacion: string };
    /** Se registró un reintegro de lo descontado de más (PL-8d). */
    'planilla.reintegro_registrado': DatosDelReintegroEnElEvento;
    'planilla.reintegro_anulado': DatosDelReintegroEnElEvento & AnulacionContable;
    /** Se condonó un anticipo o una deuda con el patrono (PL-8d, A1). */
    'planilla.condonacion_registrada': DatosDeLaCondonacionEnElEvento;
    /** Se anuló por error de registro una condonación que había quedado pendiente de su contador (PL-8g). */
    'planilla.condonacion_anulada': DatosDeLaCondonacionAnuladaEnElEvento;
    /** Se le cargó al trabajador una deuda por daños o su aumento (PL-8d, A2). */
    'planilla.deuda_registrada': DatosDeLaDeudaPorDanosEnElEvento;
    /** Se anuló por error de registro una deuda por daños. */
    'planilla.deuda_anulada': DatosDeLaDeudaAnuladaEnElEvento;
    /** Se pagó un anticipo de salario (PL-8). */
    'planilla.anticipo_pagado': DatosDelAnticipoEnElEvento;
    /**
     * Se anuló un anticipo: `fechaDeAnulacion` es la fecha contable de la reversa. `tipo` distingue la reversión del pago
     * por Bancos (el dinero volvió) de la condonación (entregado sin Bancos, sin devolución): en ese caso
     * `saldoCondonadoCentavos` es lo que se dejó de cobrar. Cerrar un anticipo con saldo también se informa como
     * condonación. Contabilidad la deja como hecho pendiente visible hasta que el contador defina su tratamiento (salario
     * afecto a IGSS e ISR o gasto no deducible, PL-8c); no mueve la cuenta por cobrar.
     */
    'planilla.anticipo_anulado': DatosDelAnticipoEnElEvento &
      AnulacionContable & {
        tipo: 'reversion' | 'condonacion';
        saldoCondonadoCentavos: number;
        /**
         * Solo al anular por error de registro un anticipo entregado sin Bancos: si el original lo recogió la apertura,
         * Contabilidad hace la partida (a otra persona) o deja el pendiente (no salió). `fecha` es la de la entrega original.
         */
        dineroDeLaCaja?: 'no_salio' | 'a_otra_persona';
        nombreDelTrabajador?: string;
        /** El anticipo correcto, si el dinero salió a otra persona: las dos partidas se hacen o ninguna. */
        corregidoEnDescuentoId?: string;
        /** La entrega de un anticipo de un retiro se marcó por error: el efectivo sigue en el retiro. */
        entregaDeshecha?: true;
      };
    /** Se aprobó una planilla: Contabilidad registra el devengo y Cultivos recibe el costo. */
    'planilla.planilla_aprobada': DatosDeLaPlanillaEnElEvento;
    /** Se anuló una planilla aprobada: `fechaDeAnulacion` es la fecha contable de la reversa. */
    'planilla.planilla_anulada': DatosDeLaPlanillaEnElEvento & { fechaDeAnulacion: string };
  }
}
