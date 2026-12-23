import type { Correlativos } from '../../../core/compartido/aplicacion/correlativos.js';
import type { NumeradorDeCastigos } from '../../aplicacion/puertos/puertos-de-castigos.js';

/** El número del castigo, correlativo por empresa y año; sin huecos si la operación se deshace. */
export class NumeradorDeCastigosDrizzle implements NumeradorDeCastigos {
  constructor(private readonly correlativos: Correlativos) {}

  siguiente(fecha: string): Promise<{ numero: number; anio: number }> {
    return this.correlativos.siguiente('cuentas-por-cobrar.castigos', fecha);
  }
}
