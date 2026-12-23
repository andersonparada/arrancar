import { ErrorEsperado } from '../../core/compartido/dominio/errores.js';
import { ligadoPorSuOrigen, type MovimientoLigado } from '../../core/contratos/bancos-movimientos-ligados.contratos.js';
import { exigirRetiroAnulable, type RevisionDeAnulacion } from './reglas-del-retiro.js';
import type { RetiroDeEfectivo } from './retiros.js';

/** El retiro cuyo cheque o nota es ese movimiento, con lo que decide si se anula. */
export interface RetiroDeUnMovimiento extends RevisionDeAnulacion {
  movimientoId: string;
  retiro: Pick<RetiroDeEfectivo, 'estado' | 'numero' | 'anioDeNumero'>;
}

function seRechaza({ retiro, ...revision }: RetiroDeUnMovimiento): boolean {
  try {
    exigirRetiroAnulable(retiro, revision);
    return false;
  } catch (error) {
    if (error instanceof ErrorEsperado) return true;
    throw error;
  }
}

/** Con la misma regla con la que se rechaza anular; de un retiro ya anulado no se dice nada. */
export function movimientosLigadosARetiros(retiros: readonly RetiroDeUnMovimiento[]): MovimientoLigado[] {
  return retiros
    .filter((uno) => uno.retiro.estado !== 'anulado' && seRechaza(uno))
    .map(({ movimientoId, retiro, conciliado }) => {
      const cobrado = retiro.estado === 'liquidado' ? 'retiro_cobrado_liquidado' : 'retiro_cobrado';
      return ligadoPorSuOrigen('cuentas-por-pagar', movimientoId, conciliado ? cobrado : undefined);
    });
}
