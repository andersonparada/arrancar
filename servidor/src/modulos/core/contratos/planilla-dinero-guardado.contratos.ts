/**
 * Pagar a la gente «Del dinero guardado de las ventas» (CXC-DG-C, `diseno-dinero-guardado-salidas-y-conteo.md` §19 y
 * §20 M-5). Planilla ordena la salida y avisa de su anulación dentro de la misma transacción del pago: si no se puede,
 * no queda nada. El dinero va en centavos enteros (quetzales).
 */

/** Lo que paga la salida: exactamente uno de los dos. */
export interface DocumentoPagadoConLoGuardado {
  pagoDePlanillaId?: string;
  anticipoDePlanillaId?: string;
}

export interface SalidaParaPlanilla extends DocumentoPagadoConLoGuardado {
  /** La fecha del pago. */
  fecha: string;
  montoCentavos: number;
  entregadoA: string;
  /**
   * Los pagos anulados de las mismas planillas. Si en `fecha` no alcanza el efectivo y lo de alguno volvió después, quien
   * guarda el dinero explica que volvió al anularlo.
   */
  pagosAnulados?: string[];
  /** Con qué motivo queda la salida; sin él, «Pago anotado en Planilla». */
  motivo?: string;
}

/** Lo que Planilla pregunta antes de corregir el día de un pago o de anotarlo con un día real anterior. */
export interface PagoPorRevisar {
  /** El pago que se corrige; `null` si todavía no se registra. */
  pagoDePlanillaId: string | null;
  /** La fecha del pago en los libros. */
  fechaContable: string;
  /** El día en que de verdad se entregó. */
  fechaDeEntrega: string;
  montoCentavos: number;
  /** Cuándo se anotó el pago (ISO). */
  anotadoEn: string;
}

export interface RevisionDelPago {
  /** Algún conteo desde la menor de las dos fechas, incluida. */
  hayConteoDesde: boolean;
  /** La salida del pago sigue con su misma fecha. */
  salidaEnLaFecha: boolean;
  avisos: { codigo: string; detalle: string }[];
}

/** La salida del pago anterior se anula con su misma fecha y sale la del pago nuevo con la suya. */
export interface ReposicionDeSalida {
  pagoAnteriorId: string;
  motivo: string;
  salida: SalidaParaPlanilla;
}

export interface PagoEnEfectivoAnulado extends DocumentoPagadoConLoGuardado {
  /** La de la anulación: lo que salió del dinero guardado solo se anula con fecha de hoy. */
  fecha: string;
  motivo: string;
  /** El anticipo correcto, cuando el dinero sí salió pero a otra persona. */
  corregido?: { anticipoDePlanillaId: string; montoCentavos: number; entregadoA: string };
}

declare module './planilla.contratos.js' {
  interface DatosDelPagoEnElEvento {
    /** Solo al corregir la fecha de un pago: rotula la reversa y el pago nuevo. */
    correccion?: { numero: number; anio: number; entregadoEl: string };
  }
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /**
     * El turno del dinero guardado, hasta el fin de la transacción. Planilla lo pide antes de publicar a Contabilidad:
     * quien saca el dinero toma primero este turno y después el de contabilizar, y en el orden contrario se traban.
     */
    'cuentas-por-cobrar.tomar_dinero_guardado': { datos: Record<string, never>; respuesta: void };
    'cuentas-por-cobrar.sacar_para_planilla': { datos: SalidaParaPlanilla; respuesta: { salidaId: string } };
    /** No escribe nada; exige el permiso de sacar, como pagar. */
    'cuentas-por-cobrar.revisar_pago_de_planilla': { datos: PagoPorRevisar; respuesta: RevisionDelPago };
    'cuentas-por-cobrar.reponer_salida_de_planilla': { datos: ReposicionDeSalida; respuesta: void };
  }
  interface PreguntasEntreModulos {
    /** ¿Ese pago o anticipo tiene una salida vigente del dinero guardado? Quien no la tiene responde `null`. */
    'planilla.salio_del_dinero_guardado': { datos: DocumentoPagadoConLoGuardado; respuesta: true | null };
  }
  interface AvisosEntreModulos {
    /** Quien guardó la salida la anula o la liga al anticipo correcto; sin salida de ese documento, no hace nada. */
    'planilla.pago_en_efectivo_anulado': PagoEnEfectivoAnulado;
  }
}

export {};
