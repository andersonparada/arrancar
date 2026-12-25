import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { RegimenDeIsrDeLaEmpresa } from '../aplicacion/aviso-de-reserva-de-indemnizacion.js';
import type { RegimenDeIvaDeLaEmpresa } from '../aplicacion/puertos/puertos-de-provisiones.js';

/**
 * Los regímenes que da el Libro de compras (orden `libro-de-compras.regimen_en_la_fecha`, por el mediador y dentro de
 * la transacción de quien pregunta). Sin ese módulo activo o sin datos fiscales, `null`.
 */
export class RegimenesEnMediador implements RegimenDeIvaDeLaEmpresa, RegimenDeIsrDeLaEmpresa {
  async regimenIva(contexto: ContextoEmpresa, fecha: string): Promise<string | null> {
    return (await this.regimenes(contexto, fecha))?.regimenIva ?? null;
  }

  async regimenIsr(contexto: ContextoEmpresa, fecha: string): Promise<{ regimenIsr: string | null } | null> {
    return this.regimenes(contexto, fecha);
  }

  private async regimenes(contexto: ContextoEmpresa, fecha: string) {
    try {
      return await mediador.enviar(contexto as Operador, 'libro-de-compras.regimen_en_la_fecha', { fecha });
    } catch (error) {
      if (error instanceof ModuloNoDisponible) return null;
      throw error;
    }
  }
}
