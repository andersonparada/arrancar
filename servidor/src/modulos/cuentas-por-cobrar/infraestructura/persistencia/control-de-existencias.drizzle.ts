import type { ControlDeExistencias } from '../../aplicacion/puertos/control-de-existencias.js';
import { ConsultasParaVenderDrizzle } from './consultas-para-vender.drizzle.js';

/** Lee la función de la empresa y el módulo con la transacción en curso, igual que la venta. */
export class ControlDeExistenciasDrizzle implements ControlDeExistencias {
  private readonly consultas = new ConsultasParaVenderDrizzle();

  async activo(cuentaId: string): Promise<boolean> {
    const funciones = await this.consultas.funciones();
    return Boolean(funciones?.controlDeExistencias) && this.consultas.inventariosContratados(cuentaId);
  }
}
