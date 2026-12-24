import type { PeriodosContables } from '../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/bancos.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { CierresDelDeposito } from '../aplicacion/puertos/puertos-de-depositos.js';

/** Pregunta a Bancos y a Contabilidad por el mediador. Sin Contabilidad, el mes está abierto. */
export class CierresDelDepositoEnMediador implements CierresDelDeposito {
  constructor(private readonly periodos: PeriodosContables) {}

  async estaCerrada(operador: Operador, cuentaBancariaId: string, fecha: string): Promise<boolean> {
    const { conciliadaHasta } = await mediador.enviar(operador, 'bancos.conciliada_hasta', { cuentaBancariaId });
    if (conciliadaHasta !== null && fecha <= conciliadaHasta) return true;
    return !(await this.periodos.estadoDe(operador, fecha)).abierta;
  }
}
