import { exigirFueraDelCierre } from '../../../dominio/cierre.js';
import type { FechaDeCierre } from '../../puertos/cierres-de-ganaderia.js';

/**
 * Lo que llaman los casos de uso que cambian existencias antes de escribir: rechaza la operación si alguna de sus
 * fechas cae dentro del cierre de Ganadería (§3.11). Corre dentro de la unidad de trabajo del llamador.
 */
export class RevisorDelCierre {
  constructor(private readonly cierre: FechaDeCierre) {}

  /**
   * Se pasan la fecha del evento y, al anular o corregir, también la del registro que ya existía.
   * @throws PeriodoCerradoEnGanaderia si alguna fecha es igual o anterior a la de cierre.
   */
  async exigirAbierto(...fechas: (string | null)[]): Promise<void> {
    exigirFueraDelCierre(fechas, await this.cierre.fechaVigente());
  }
}
