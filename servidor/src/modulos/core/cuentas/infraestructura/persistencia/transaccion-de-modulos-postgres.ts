import type { BaseDatos } from '../../../base-datos/conexion.js';
import { conTransaccionDeCuenta } from '../../../compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { fijarVariablesDeCuenta } from '../../../compartido/infraestructura/variables-de-seguridad.js';
import type { CuentaId } from '../../../compartido/dominio/identificador.js';
import type { RepositorioCuentas } from '../../aplicacion/puertos/repositorio-cuentas.js';
import type { TransaccionDeModulos } from '../../aplicacion/puertos/transaccion-de-modulos.js';
import { tomarCandadoExclusivoDeModulos } from './candado-de-modulos.js';
import { RepositorioCuentasDrizzle } from './repositorio-cuentas.drizzle.js';

export class TransaccionDeModulosPostgres implements TransaccionDeModulos {
  constructor(private readonly bd: BaseDatos) {}

  ejecutarExclusiva<Resultado>(
    cuentaId: CuentaId,
    trabajo: (repositorio: RepositorioCuentas) => Promise<Resultado>,
  ): Promise<Resultado> {
    return this.bd.transaction(async (tx) => {
      await tomarCandadoExclusivoDeModulos(tx, cuentaId.valor);
      await fijarVariablesDeCuenta(tx, { cuentaId: cuentaId.valor, usuarioId: null });
      const repositorio = new RepositorioCuentasDrizzle(() => tx);
      return conTransaccionDeCuenta({ transaccion: tx, cuentaId: cuentaId.valor }, () => trabajo(repositorio));
    });
  }
}
