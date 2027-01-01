import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { UmbralDelAvisoDeMerma } from '../aplicacion/puertos/margenes-de-merma.js';

/** Lee `inventarios.mermas.porcentaje_que_avisa` (empresa, instalación o el predeterminado). */
export class UmbralDelAvisoDeMermaEnConfiguracion implements UmbralDelAvisoDeMerma {
  paraEmpresa({ cuentaId, empresaId }: ContextoEmpresa): Promise<number | null> {
    return configuracion.lector.obtener<number | null>('inventarios.mermas.porcentaje_que_avisa', {
      cuentaId,
      empresaId,
    });
  }
}
