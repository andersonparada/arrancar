import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import type { MesesContables } from '../aplicacion/puertos/compras-ya-contadas.js';

/** Solo Contabilidad: marcar no mueve la bodega, así que el cierre de Inventarios no cuenta. */
export class MesesContablesEnMediador implements MesesContables {
  private readonly periodos = new PeriodosContablesEnMediador();

  async primerDiaAbierto(operador: Operador, fecha: string): Promise<string | null> {
    const estado = await this.periodos.estadoDe(operador, fecha);
    return estado.abierta ? null : estado.primerDiaAbierto;
  }
}
