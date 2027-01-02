import '../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { mediador } from '../../core/mediador/contexto.js';

/**
 * De esos movimientos de Bancos, los que tienen un pago vigente en Cuentas por pagar (impide anularlos). Se pregunta por
 * el mediador, también con ese módulo apagado: lo que ya guardó sigue valiendo.
 */
export async function conPagoEnCuentasPorPagar(
  operador: Operador,
  movimientoIds: readonly string[],
): Promise<ReadonlySet<string>> {
  if (movimientoIds.length === 0) return new Set();
  const respuestas = await mediador.preguntarATodosLosInstalados(operador, 'bancos.movimientos_ligados', {
    movimientoIds: [...movimientoIds],
    generadosPor: {},
  });
  const vigentes = respuestas
    .filter(({ modulo }) => modulo === 'cuentas-por-pagar')
    .flatMap(({ respuesta }) => respuesta.filter(({ impide }) => impide.includes('anular')));
  return new Set(vigentes.map(({ movimientoId }) => movimientoId));
}
