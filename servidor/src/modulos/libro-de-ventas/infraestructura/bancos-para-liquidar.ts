import { eq } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { cuentasBancarias } from '../../bancos/infraestructura/persistencia/cuentas-bancarias.tablas.js';
import type { BancosParaLiquidar } from '../aplicacion/puertos/puertos-de-liquidaciones.js';

const MODULO_DE_BANCOS = 'bancos';

/**
 * Lo que las liquidaciones necesitan de Bancos: si el módulo está activo en la cuenta, y si una cuenta existe en la
 * empresa. Solo lee la tabla (la llave `usaTablasDe`); la seguridad por empresa (RLS) oculta las cuentas de otras.
 */
export class BancosParaLiquidarEnRegistro implements BancosParaLiquidar {
  constructor(private readonly modulosActivos: ModulosActivosDeLaCuenta) {}

  async estaActivo({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has(MODULO_DE_BANCOS);
  }

  async cuentaExiste(cuentaBancariaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: cuentasBancarias.id })
      .from(cuentasBancarias)
      .where(eq(cuentasBancarias.id, cuentaBancariaId))
      .limit(1);
    return fila !== undefined;
  }
}
