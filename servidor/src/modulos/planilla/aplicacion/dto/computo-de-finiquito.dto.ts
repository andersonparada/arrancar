import type { ComputoDeFiniquito, PrestacionDeFiniquito } from '../../dominio/calculo/finiquito/tipos.js';

/** El detalle de una prestación del finiquito como lo ve la pantalla: el dinero en texto con dos decimales. */
export interface ComputoDeFiniquitoDto {
  reciboId: string;
  prestacion: PrestacionDeFiniquito;
  periodoDePrestacion: string | null;
  computoDesde: string;
  computoHasta: string;
  diasComputados: string;
  ventanaDesde: string;
  ventanaHasta: string;
  metodo: ComputoDeFiniquito['metodo'];
  baseDeLaVentana: string;
  salarioUsado: string;
  salarioAlternativo: string | null;
  divisorAnual: number;
  diasDeDerecho: string | null;
  diasGozados: string | null;
  diasPendientesIniciales: string | null;
  calculado: string;
  yaPagado: string;
  monto: string;
  provisionado: string;
}
