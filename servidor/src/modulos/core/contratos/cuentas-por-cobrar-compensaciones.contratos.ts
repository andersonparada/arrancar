/**
 * Lo que Ventas y cobros avisa de una compensación (COMP-2): lo que se le debe a una persona o empresa se dio por pagado
 * con lo que ella debe, sin mover dinero. Ninguna de sus dos mitades publica eventos de cobro ni de pago: estos dos son
 * los únicos. Se publican dentro de la transacción de la compensación. El dinero va en centavos (quetzales).
 */

/** Lo que la compensación rebajó de un documento por cobrar y desde qué día cuenta en él. */
export interface AplicacionDeCompensacionEnElEvento {
  cargoId: string;
  /** `AAAA-MM-DD`: la de la compensación o, si el saldo del cargo se reabrió después, la posterior en que cabe. */
  fecha: string;
  montoCentavos: number;
}

export interface DatosDeCompensacion {
  empresaId: string;
  compensacionId: string;
  /** Como se lee: `7/2026`. */
  numero: string;
  clienteId: string;
  proveedorId: string;
  /** `AAAA-MM-DD`. */
  fecha: string;
  montoCentavos: number;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** Debe Proveedores y Haber Clientes, por el monto, en la fecha de la compensación. */
    'cuentas-por-cobrar.compensacion_registrada': DatosDeCompensacion & {
      porCobrar: AplicacionDeCompensacionEnElEvento[];
    };
    /** Se anuló entera: se reversa lo que hizo, con `fechaDeAnulacion`. */
    'cuentas-por-cobrar.compensacion_anulada': DatosDeCompensacion & { fechaDeAnulacion: string };
  }
}
