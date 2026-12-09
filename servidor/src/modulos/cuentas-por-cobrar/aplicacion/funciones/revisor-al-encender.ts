import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { CajaSinBancos } from '../../dominio/errores-de-funciones.js';
import type { CambiosDeFunciones } from '../../dominio/funciones-de-empresa.js';

/** Los módulos que la cuenta tiene activos y de los que depende encender una función. */
export interface ModulosParaEncender {
  bancosActivo(operador: Operador): Promise<boolean>;
}

/**
 * Las reglas para encender una función: la **caja** exige el módulo Bancos activo en la cuenta (decisión del
 * 2026-12-02: lo que entra a la caja se deposita y se concilia en un banco). Fiar, la cartera y el crédito no lo piden.
 */
export class RevisorAlEncender {
  constructor(private readonly modulos: ModulosParaEncender) {}

  /** @throws CajaSinBancos */
  async revisar({ enciende }: CambiosDeFunciones, operador: Operador): Promise<void> {
    if (enciende.includes('caja') && !(await this.modulos.bancosActivo(operador))) throw new CajaSinBancos();
  }
}
