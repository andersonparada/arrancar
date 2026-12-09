import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ModulosActivosDeLaCuenta } from '../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { FuncionesDeEmpresa } from '../../aplicacion/puertos/puertos-de-movimientos.js';
import { funcionesDeEmpresa } from './funciones-de-empresa.tablas.js';

/** Qué tiene encendido la empresa activa (una fila por empresa; RLS por empresa). */
export class FuncionesDeEmpresaDrizzle implements FuncionesDeEmpresa {
  constructor(private readonly modulosActivos: ModulosActivosDeLaCuenta) {}

  /** Con el módulo Inventarios activo en la cuenta y el control de existencias encendido en la empresa (§24.2). */
  async controlaExistencias(cuentaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ controla: funcionesDeEmpresa.controlDeExistencias })
      .from(funcionesDeEmpresa);
    if (!fila?.controla) return false;
    return (await this.modulosActivos.activosPara(cuentaId)).has('inventarios');
  }

  async cajaEncendida(): Promise<boolean> {
    const [fila] = await transaccionEnCurso().select({ caja: funcionesDeEmpresa.caja }).from(funcionesDeEmpresa);
    return fila?.caja ?? false;
  }

  async bancosActivo(cuentaId: string): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has('bancos');
  }
}
