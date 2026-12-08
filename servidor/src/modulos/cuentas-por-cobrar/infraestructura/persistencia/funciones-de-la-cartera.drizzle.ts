import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FuncionesDeLaCartera } from '../../aplicacion/puertos/puertos-de-documentos.js';
import { funcionesDeEmpresa } from './funciones-de-empresa.tablas.js';

/**
 * Lee el interruptor de la cartera de la empresa activa, con la transacción en curso (la seguridad por empresa deja una
 * sola fila). Si la fila faltara, la cartera cuenta como apagada: falla cerrado.
 */
export class FuncionesDeLaCarteraDrizzle implements FuncionesDeLaCartera {
  async carteraEncendida(): Promise<boolean> {
    const [fila] = await transaccionEnCurso().select({ cartera: funcionesDeEmpresa.cartera }).from(funcionesDeEmpresa);
    return fila?.cartera ?? false;
  }
}
