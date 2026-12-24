import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/contabilidad.contratos.js';
import type { PropositoDeSaldos } from '../../core/contratos/contabilidad.contratos.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { mediador } from '../../core/mediador/contexto.js';
import { comprasReversadasDespues } from './persistencia/compras-reversadas-despues.js';
import type { SaldosDeLosModulos, SaldosDeUnModulo } from '../aplicacion/puertos/puertos-de-apertura.js';

/** Pregunta por el mediador; responden solo los módulos activos en la cuenta y que tengan algo que decir. */
export class SaldosDeLosModulosEnMediador implements SaldosDeLosModulos {
  async preguntar(
    operador: Operador,
    datos: { fecha: string; proposito: PropositoDeSaldos },
  ): Promise<SaldosDeUnModulo[]> {
    const { cuentaId, empresaId } = operador;
    const diasDeAvisoDelPuente = await configuracion.lector.obtener<number>(
      'contabilidad.inventarios.dias_de_aviso_del_puente',
      { cuentaId, empresaId },
    );
    const reversadas = datos.proposito === 'cuadratura' ? await comprasReversadasDespues(datos.fecha) : [];
    const pregunta = {
      ...datos,
      diasDeAvisoDelPuente,
      ...(reversadas.length > 0 && { comprasReversadasDespues: reversadas }),
    };
    const respuestas = await mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', pregunta);
    return respuestas.map(({ modulo, respuesta }) => ({ modulo, saldos: respuesta }));
  }
}
