import type { Correlativos } from '../../../core/compartido/aplicacion/correlativos.js';
import type { NumeradorDeDevoluciones } from '../../aplicacion/puertos/puertos-de-devoluciones.js';

/** El número de la devolución, correlativo por empresa y año; sin huecos si la operación se deshace. */
export class NumeradorDeDevolucionesDrizzle implements NumeradorDeDevoluciones {
  constructor(private readonly correlativos: Correlativos) {}

  siguiente(fecha: string): Promise<{ numero: number; anio: number }> {
    return this.correlativos.siguiente('cuentas-por-cobrar.devoluciones', fecha);
  }
}
