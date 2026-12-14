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

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** Se aprobó una planilla: Contabilidad registra el devengo y Cultivos recibe el costo. */
    'planilla.planilla_aprobada': DatosDeLaPlanillaEnElEvento;
    /** Se anuló una planilla aprobada: `fechaDeAnulacion` es la fecha contable de la reversa. */
    'planilla.planilla_anulada': DatosDeLaPlanillaEnElEvento & { fechaDeAnulacion: string };
  }
}
