import type { TerceroElegible, TercerosDeLaCuenta } from '../aplicacion/puertos/terceros-de-la-cuenta.js';
import { TerceroDelMovimiento } from '../aplicacion/tercero-del-movimiento.js';

export const CLIENTE_DE_PRUEBA = '0190a000-0000-7000-8000-0000000000c1';
export const OTRO_CLIENTE_DE_PRUEBA = '0190a000-0000-7000-8000-0000000000c2';
export const CLIENTE_INACTIVO_DE_PRUEBA = '0190a000-0000-7000-8000-0000000000c3';

/** Los terceros de la cuenta: cualquier otro id es «de otra cuenta». */
export class TercerosEnMemoria implements TercerosDeLaCuenta {
  private readonly propios = new Map<string, TerceroElegible>([
    [CLIENTE_DE_PRUEBA, { nombre: 'Cliente Uno', activo: true }],
    [OTRO_CLIENTE_DE_PRUEBA, { nombre: 'Cliente Dos', activo: true }],
    [CLIENTE_INACTIVO_DE_PRUEBA, { nombre: 'Cliente Inactivo', activo: false }],
  ]);

  async buscar(terceroId: string): Promise<TerceroElegible | null> {
    return this.propios.get(terceroId) ?? null;
  }
}

export const terceroDePrueba = () => new TerceroDelMovimiento(new TercerosEnMemoria());
