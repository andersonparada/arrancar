import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticaDePrestaciones } from '../aplicacion/puertos/puertos-de-pagos-de-prestacion.js';

/** Lee de la configuración (empresa, instalación o predeterminado) lo que la empresa decide de los pagos de aguinaldo y Bono 14. */
export class PoliticaDePrestacionesEnConfiguracion implements PoliticaDePrestaciones {
  tolerarUltimoMes({ cuentaId, empresaId }: ContextoEmpresa): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('planilla.prestaciones.tolerar_ultimo_mes_del_periodo', {
      cuentaId,
      empresaId,
    });
  }

  toleranciaDeMas({ cuentaId, empresaId }: ContextoEmpresa): Promise<number> {
    return configuracion.lector.obtener<number>('planilla.aprobacion.tolerancia_prestacion_de_mas', {
      cuentaId,
      empresaId,
    });
  }
}
