import type { LineaDeVentaRegistrada } from './libro-de-ventas.contratos.js';

/** La SAT rechazó la nota de crédito o de abono: deja de rebajar el IVA y su monto queda por regularizar. */
export interface NotaRechazadaRegistrada {
  documentoId: string;
  empresaId: string;
  clienteId: string | null;
  /** La emisión de la nota: el IVA vuelve a su mes. */
  fechaEmision: string;
  totalCentavos: number;
  lineas: LineaDeVentaRegistrada[];
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'libro-de-ventas.nota_rechazada_sin_efecto': NotaRechazadaRegistrada;
  }
}
