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
}

export interface PagoEnEfectivoAnulado extends DocumentoPagadoConLoGuardado {
  /** La de la anulación: lo que salió del dinero guardado solo se anula con fecha de hoy. */
  fecha: string;
  motivo: string;
  /** El anticipo correcto, cuando el dinero sí salió pero a otra persona. */
  corregido?: { anticipoDePlanillaId: string; montoCentavos: number; entregadoA: string };
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /**
     * El turno del dinero guardado, hasta el fin de la transacción. Planilla lo pide antes de publicar a Contabilidad:
     * quien saca el dinero toma primero este turno y después el de contabilizar, y en el orden contrario se traban.
     */
    'cuentas-por-cobrar.tomar_dinero_guardado': { datos: Record<string, never>; respuesta: void };
    'cuentas-por-cobrar.sacar_para_planilla': { datos: SalidaParaPlanilla; respuesta: { salidaId: string } };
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
