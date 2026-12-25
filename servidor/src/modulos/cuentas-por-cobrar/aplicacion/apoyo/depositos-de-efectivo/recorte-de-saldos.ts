import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { DatosDeDepositoDto } from '../../dto/deposito-de-efectivo.dto.js';
import { operadorTienePermiso } from '../../exigir-permiso.js';

export const PERMISO_DE_VER_SALDOS = 'cuentas-por-cobrar.reportes-de-cartera.ver';

/**
 * Cuánto pasó de lo guardado y cuánto del tope de hoy dejan deducir el saldo del dinero guardado: solo los ve quien ve
 * ese saldo (CXC-DG, apartado 4). El motivo, que escribió una persona, sí se muestra.
 */
export class RecorteDeSaldosDelDeposito {
  constructor(private readonly permisosDeUsuario: PermisosDeUsuario) {}

  async aplicar<D extends DatosDeDepositoDto>(operador: Operador, depositos: D[]): Promise<D[]> {
    if (await operadorTienePermiso(this.permisosDeUsuario, operador, PERMISO_DE_VER_SALDOS)) return depositos;
    return depositos.map((deposito) => {
      const recortado = { ...deposito };
      delete recortado.excesoSobreLoGuardado;
      delete recortado.sobreElTopeDeHoy;
      return recortado;
    });
  }

  async aUno<D extends DatosDeDepositoDto>(operador: Operador, deposito: D): Promise<D> {
    const [recortado] = await this.aplicar(operador, [deposito]);
    return recortado!;
  }
}
