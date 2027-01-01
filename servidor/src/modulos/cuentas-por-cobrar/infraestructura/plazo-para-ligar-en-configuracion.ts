import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PlazoParaLigar } from '../aplicacion/casos-uso/ligas/buscar-ventas-por-ligar.js';

const DIAS = 'cuentas-por-cobrar.facturas.dias_para_ligar_sin_cliente';
const DIAS_DEL_DIA = 'cuentas-por-cobrar.facturas.dias_para_la_factura_del_dia';

export class PlazoParaLigarEnConfiguracion implements PlazoParaLigar {
  dias({ cuentaId, empresaId }: ContextoEmpresa): Promise<number | null> {
    return configuracion.lector.obtener<number | null>(DIAS, { cuentaId, empresaId });
  }

  diasDeLaFacturaDelDia({ cuentaId, empresaId }: ContextoEmpresa): Promise<number> {
    return configuracion.lector.obtener<number>(DIAS_DEL_DIA, { cuentaId, empresaId });
  }
}
