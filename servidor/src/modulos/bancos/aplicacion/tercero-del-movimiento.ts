import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { TerceroInactivo } from '../dominio/errores-de-tercero.js';
import type { TercerosDeLaCuenta } from './puertos/terceros-de-la-cuenta.js';

/** Revisa de quién se dice que es un movimiento antes de guardarlo (CT-TER-B). */
export class TerceroDelMovimiento {
  constructor(private readonly terceros: TercerosDeLaCuenta) {}

  /**
   * Sin tercero, o con el que el movimiento ya tenía (`actual`, aunque hoy esté inactivo), no hay nada que revisar.
   * @throws RecursoNoEncontrado si no existe en la cuenta; TerceroInactivo si está inactivo.
   */
  async exigirElegible(terceroId: string | null | undefined, actual: string | null = null): Promise<void> {
    if (!terceroId || terceroId === actual) return;
    const tercero = await this.terceros.buscar(terceroId);
    if (!tercero) throw new RecursoNoEncontrado('El cliente o proveedor');
    if (!tercero.activo) throw new TerceroInactivo();
  }
}
