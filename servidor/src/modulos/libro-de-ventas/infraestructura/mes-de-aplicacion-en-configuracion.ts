import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { LectorDelMesDeAplicacion } from '../aplicacion/puertos/puertos-de-retenciones.js';
import type { MesDeAplicacion, ReglasDelMes } from '../dominio/retenciones/mes-de-aplicacion.js';

const DE_LOS_PRIVADOS = 'libro-de-ventas.retenciones.mes_de_aplicacion_del_iva';
const DEL_SECTOR_PUBLICO = 'libro-de-ventas.retenciones.mes_de_aplicacion_del_sector_publico';

/** En qué mes resta la empresa el IVA que le retienen, leído de su configuración. */
export class MesDeAplicacionEnConfiguracion implements LectorDelMesDeAplicacion {
  async paraEmpresa({ cuentaId, empresaId }: Operador): Promise<ReglasDelMes> {
    const destino = { cuentaId, empresaId };
    const { lector } = configuracion;
    return {
      privados: await lector.obtener<MesDeAplicacion>(DE_LOS_PRIVADOS, destino),
      sectorPublico: await lector.obtener<MesDeAplicacion>(DEL_SECTOR_PUBLICO, destino),
    };
  }
}
