import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { LimiteDeLaVentaMenor } from '../aplicacion/casos-uso/ligas/buscar-ventas-por-ligar.js';
import type { TopeDeVentaMenor } from '../dominio/factura-del-dia.js';

const LIMITE = 'cuentas-por-cobrar.control.tope_de_venta_menor';

export class LimiteDeLaVentaMenorEnConfiguracion implements LimiteDeLaVentaMenor {
  vigencias({ cuentaId, empresaId }: ContextoEmpresa): Promise<TopeDeVentaMenor> {
    return configuracion.lector.obtener<TopeDeVentaMenor>(LIMITE, { cuentaId, empresaId });
  }
}
