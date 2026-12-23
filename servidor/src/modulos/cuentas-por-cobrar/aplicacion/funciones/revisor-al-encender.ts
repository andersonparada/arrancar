import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { CajaSinBancos, ExistenciasSinInventarios } from '../../dominio/errores-de-funciones.js';
import type { CambiosDeFunciones } from '../../dominio/funciones-de-empresa.js';

/** Los módulos que la cuenta tiene activos y de los que depende encender una función. */
export interface ModulosParaEncender {
  bancosActivo(operador: Operador): Promise<boolean>;
  inventariosActivo(operador: Operador): Promise<boolean>;
}

/**
 * Las reglas para encender una función: la **caja** exige el módulo Bancos activo en la cuenta (decisión del
 * 2026-12-02: lo que entra a la caja se deposita y se concilia en un banco) y el **control de existencias**, el módulo
 * Inventarios. Fiar, la cartera y el crédito no piden ninguno.
 */
export class RevisorAlEncender {
  constructor(private readonly modulos: ModulosParaEncender) {}

  /** @throws CajaSinBancos o ExistenciasSinInventarios */
  async revisar({ enciende }: CambiosDeFunciones, operador: Operador): Promise<void> {
    if (enciende.includes('caja') && !(await this.modulos.bancosActivo(operador))) throw new CajaSinBancos();
    if (enciende.includes('controlDeExistencias') && !(await this.modulos.inventariosActivo(operador))) {
      throw new ExistenciasSinInventarios();
    }
  }
}
