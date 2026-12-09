import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { ConfiguracionDeLeche, RegimenDeLaEmpresa } from '../aplicacion/puertos/referencias-de-leche.js';

/**
 * El régimen de IVA que da el Libro de compras (orden `libro-de-compras.regimen_en_la_fecha`, por el mediador y dentro de
 * la transacción de quien pregunta). Sin ese módulo activo, la respuesta es «no es el general»: no hay aviso.
 */
export class RegimenDeLaEmpresaEnMediador implements RegimenDeLaEmpresa {
  async esGeneral(operador: Operador, fecha: string): Promise<boolean> {
    try {
      const regimen = await mediador.enviar(operador, 'libro-de-compras.regimen_en_la_fecha', { fecha });
      return regimen?.regimenIva === 'general';
    } catch (error) {
      if (error instanceof ModuloNoDisponible) return false;
      throw error;
    }
  }
}

/** Lee de la configuración por niveles (empresa, instalación) lo que la leche necesita. */
export class ConfiguracionDeLecheEnConfiguracion implements ConfiguracionDeLeche {
  controlPorHembra({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('ganaderia.leche.control_por_vaca', { cuentaId, empresaId });
  }
}
