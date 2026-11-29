import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/contabilidad.contratos.js';
import type { PropositoDeSaldos } from '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { SaldosDeLosModulos, SaldosDeUnModulo } from '../aplicacion/puertos/puertos-de-apertura.js';

/** Pregunta por el mediador; responden solo los módulos activos en la cuenta y que tengan algo que decir. */
export class SaldosDeLosModulosEnMediador implements SaldosDeLosModulos {
  async preguntar(
    operador: Operador,
    datos: { fecha: string; proposito: PropositoDeSaldos },
  ): Promise<SaldosDeUnModulo[]> {
    const respuestas = await mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', datos);
    return respuestas.map(({ modulo, respuesta }) => ({ modulo, saldos: respuesta }));
  }
}
