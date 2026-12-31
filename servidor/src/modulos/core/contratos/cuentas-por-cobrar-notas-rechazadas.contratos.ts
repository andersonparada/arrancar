/** La nota de crédito que la SAT rechazó (FEL-C18B): lo que Ventas y cobros cuenta a Contabilidad. */

/** El descuento que no quedó documentado se le vuelve a cobrar al cliente. */
export interface RebajaVueltaACobrar {
  empresaId: string;
  notaRechazadaId: string;
  clienteId: string;
  totalCentavos: number;
  /** `AAAA-MM-DD`. */
  fecha: string;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'cuentas-por-cobrar.rebaja_rechazada_vuelta_a_cobrar': RebajaVueltaACobrar;
  }
}
