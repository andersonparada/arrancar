import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { LectorDeNombreDeResponsiva } from '../aplicacion/puertos/lector-de-nombre-de-responsiva.js';

/** El nombre de la responsiva de la empresa, de la configuración (por omisión, «Responsiva de bienes»). */
export class NombreDeResponsivaEnConfiguracion implements LectorDeNombreDeResponsiva {
  paraEmpresa({ cuentaId, empresaId }: ContextoEmpresa): Promise<string> {
    return configuracion.lector.obtener<string>('activos-fijos.documentos.nombre_de_responsiva', {
      cuentaId,
      empresaId,
    });
  }
}
