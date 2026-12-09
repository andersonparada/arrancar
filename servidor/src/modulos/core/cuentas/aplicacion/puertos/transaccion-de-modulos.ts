import type { CuentaId } from '../../../compartido/dominio/identificador.js';
import type { RepositorioCuentas } from './repositorio-cuentas.js';

/**
 * Una transacción que tiene bloqueados los módulos de la cuenta: quien enciende algo que depende de un módulo toma el
 * candado compartido, así nadie desactiva ese módulo entre su revisión y su confirmación.
 */
export interface TransaccionDeModulos {
  ejecutarExclusiva<Resultado>(
    cuentaId: CuentaId,
    trabajo: (repositorio: RepositorioCuentas) => Promise<Resultado>,
  ): Promise<Resultado>;
}
