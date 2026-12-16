/**
 * Eventos de `planilla` (ver `mediador.contratos.ts`; diseño en `docs/modulos/diseno-planilla.md` §9.2). Se publican dentro
 * de la transacción de quien aprueba o anula. El dinero va en centavos enteros y los datos son agregados por concepto y
 * destino: nunca el detalle por trabajador, salvo en las líneas de provisión y de lo que cancela una provisión (C2), que
 * llevan `trabajadorId` porque el auxiliar de provisiones es por trabajador. Nadie los escucha todavía (Contabilidad, PL-CT).
 */

/** Una línea agregada de la planilla por concepto, destino y localidad del costo. */
export interface LineaDeEventoDePlanilla {
  conceptoId: string;
  tipo: 'ingreso' | 'descuento' | 'aporte_patronal' | 'provision';
  naturaleza: string;
  destino: 'administracion' | 'ventas' | 'produccion';
  localidadId: string;
  moduloDeRubro: 'cultivos' | 'ganaderia' | null;
  montoCentavos: number;
  /** Solo en las líneas de provisión y de lo que cancela una provisión. */
  trabajadorId: string | null;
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
}

/** Un recibo dentro de un pago. */
export interface ReciboDelEventoDePago {
  reciboId: string;
  trabajadorId: string;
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
  montoCentavos: number;
  sobranteCentavos: number;
  faltanteCentavos: number;
  /** A dónde va el faltante; nulo sin faltante (y en la apertura y la anulación). */
  destinoDelFaltante: 'cuenta_por_cobrar_al_custodio' | 'perdida' | null;
}

/** Un anticipo de salario pagado o anulado: nace una cuenta por cobrar al trabajador (`cuentas_por_cobrar_a_empleados`). */
export interface DatosDelAnticipoEnElEvento {
  empresaId: string;
  descuentoId: string;
  trabajadorId: string;
  fecha: string;
  forma: 'transferencia' | 'cheque' | 'efectivo_sin_banco';
  movimientoId: string | null;
  montoCentavos: number;
}

/** El pago de las cuotas del IGSS de un mes (una sola boleta con IRTRA e INTECAP), con lo que cancela por cuota. */
export interface DatosDeLaDeclaracionEnElEvento {
  empresaId: string;
  declaracionId: string;
  /** Primer día del mes declarado. */
  mes: string;
  fecha: string;
  movimientoId: string;
  montoCentavos: number;
  laboralCentavos: number;
  patronalCentavos: number;
  irtraCentavos: number;
  intecapCentavos: number;
}

/** El pago a la SAT del ISR retenido de un mes. */
export interface DatosDelPagoDeIsrEnElEvento {
  empresaId: string;
  pagoId: string;
  mes: string;
  fecha: string;
  movimientoId: string;
  montoCentavos: number;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** Se pagó la declaración del IGSS: cancela `cuotas_de_seguridad_social_por_pagar`. */
    'planilla.declaracion_pagada': DatosDeLaDeclaracionEnElEvento;
    /** Se anuló una declaración pagada: `fechaDeAnulacion` es la fecha contable de la reversa. */
    'planilla.pago_de_declaracion_anulado': DatosDeLaDeclaracionEnElEvento & { fechaDeAnulacion: string };
    /** Se pagó el ISR retenido de un mes: cancela `isr_de_asalariados_por_pagar`. */
    'planilla.isr_retenido_pagado': DatosDelPagoDeIsrEnElEvento;
    'planilla.pago_de_isr_anulado': DatosDelPagoDeIsrEnElEvento & { fechaDeAnulacion: string };
    /** Se pagaron recibos (PL-9): el auxiliar de sueldos por pagar necesita el detalle por trabajador. */
    'planilla.pago_registrado': DatosDelPagoEnElEvento;
    /** Se anuló un pago: `fechaDeAnulacion` es la fecha contable de la reversa. */
    'planilla.pago_anulado': DatosDelPagoEnElEvento & { fechaDeAnulacion: string };
    'planilla.retiro_abierto': DatosDelRetiroEnElEvento;
    /** Se liquidó el retiro: `sobranteCentavos` se depositó de vuelta y `faltanteCentavos` queda con su motivo. */
    'planilla.retiro_liquidado': DatosDelRetiroEnElEvento;
    'planilla.retiro_anulado': DatosDelRetiroEnElEvento & { fechaDeAnulacion: string };
    /** Se pagó un anticipo de salario (PL-8). */
    'planilla.anticipo_pagado': DatosDelAnticipoEnElEvento;
    /**
     * Se anuló un anticipo: `fechaDeAnulacion` es la fecha contable de la reversa. `tipo` distingue la reversión del pago
     * por Bancos (el dinero volvió) de la condonación (entregado sin Bancos, sin devolución): en ese caso
     * `saldoCondonadoCentavos` es lo que se dejó de cobrar. El tratamiento contable, ante el IGSS y en el ISR de lo
     * condonado lo define el contador antes de que Contabilidad lo consuma.
     */
    'planilla.anticipo_anulado': DatosDelAnticipoEnElEvento & {
      fechaDeAnulacion: string;
      tipo: 'reversion' | 'condonacion';
      saldoCondonadoCentavos: number;
    };
    /** Se aprobó una planilla: Contabilidad registra el devengo y Cultivos recibe el costo. */
    'planilla.planilla_aprobada': DatosDeLaPlanillaEnElEvento;
    /** Se anuló una planilla aprobada: `fechaDeAnulacion` es la fecha contable de la reversa. */
    'planilla.planilla_anulada': DatosDeLaPlanillaEnElEvento & { fechaDeAnulacion: string };
  }
}
