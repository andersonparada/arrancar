import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { AvisosDeMarca } from '../aplicacion/puertos/puertos-de-marca-de-inventario.js';

/** El aviso va por el mediador, dentro de la transacción en curso: el libro no importa a quien lo escucha. */
export class AvisosDeMarcaEnMediador implements AvisosDeMarca {
  avisarPorMarcar(operador: Operador, aviso: { lineaId: string; documentoId: string }): Promise<void> {
    return mediador.avisar(operador, 'libro-de-compras.linea_por_marcar_como_inventario', aviso);
  }
}
