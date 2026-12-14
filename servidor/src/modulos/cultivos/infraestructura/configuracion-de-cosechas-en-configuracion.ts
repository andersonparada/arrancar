import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeCosechas, ParametrosDeCosecha } from '../aplicacion/puertos/cosechas.js';

type Destino = { cuentaId: string; empresaId: string };

/** Lee de la configuración por niveles lo que la empresa fijó para sus cosechas (`cultivos.cosecha.*`, `cultivos.carencia.*`). */
export class ConfiguracionDeCosechasEnConfiguracion implements ConfiguracionDeCosechas {
  async obtener({ cuentaId, empresaId }: Destino): Promise<ParametrosDeCosecha> {
    const destino = { cuentaId, empresaId };
    const [costoProvisional, bloquearPorCarencia] = await Promise.all([
      configuracion.lector.obtener<'estimado' | 'acumulado'>('cultivos.cosecha.costo_provisional', destino),
      configuracion.lector.obtener<boolean>('cultivos.carencia.bloquear_cosecha', destino),
    ]);
    return { costoProvisional, bloquearPorCarencia };
  }
}
