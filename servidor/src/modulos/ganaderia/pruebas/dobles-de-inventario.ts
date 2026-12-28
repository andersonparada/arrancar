import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { InventarioDeGanaderia, PedidoDeDescarga } from '../aplicacion/puertos/inventario-de-ganaderia.js';

/**
 * El inventario de la prueba: recuerda las salidas pedidas y las anuladas. `fallar` hace que la próxima salida se
 * rechace, como cuando Inventarios no tiene existencia.
 */
export class InventarioEnMemoria implements InventarioDeGanaderia {
  readonly salidas: (PedidoDeDescarga & { documentoId: string })[] = [];
  readonly anuladas: { origenId: string; motivo: string }[] = [];
  fallar: Error | null = null;
  activo = true;

  async estaActivo(): Promise<boolean> {
    return this.activo;
  }

  async descargar(_operador: Operador, pedido: PedidoDeDescarga): Promise<string> {
    if (this.fallar) throw this.fallar;
    const documentoId = crypto.randomUUID();
    this.salidas.push({ ...pedido, documentoId });
    return documentoId;
  }

  async anularDescarga(_operador: Operador, descarga: { origenId: string; motivo: string }): Promise<void> {
    this.anuladas.push(descarga);
  }
}
