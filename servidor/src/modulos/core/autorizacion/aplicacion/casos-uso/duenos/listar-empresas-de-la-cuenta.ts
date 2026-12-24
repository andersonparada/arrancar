import type { EmpresasDeLaCuenta } from '../../puertos/duenos-de-empresas.js';

/** Para soporte: las empresas de una cuenta, para elegir en cuál administrar los dueños. */
export class ListarEmpresasDeLaCuenta {
  constructor(private readonly empresas: EmpresasDeLaCuenta) {}

  ejecutar(cuentaId: string) {
    return this.empresas.listar(cuentaId);
  }
}
