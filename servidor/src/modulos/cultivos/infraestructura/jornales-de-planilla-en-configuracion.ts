import { configuracion } from '../../core/configuracion/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { JornalesDePlanilla } from '../aplicacion/puertos/labores-del-dia.js';

/** `cultivos.jornales.origen` y `…origen_desde`, que solo rigen con Planilla activa (§10.3). */
export class JornalesDePlanillaEnConfiguracion implements JornalesDePlanilla {
  private readonly modulos = new ModulosActivosDeLaCuentaEnRegistro();

  async rigeDesde({ cuentaId, empresaId }: { cuentaId: string; empresaId: string | null }): Promise<string | null> {
    if (!(await this.modulos.activosPara(cuentaId)).has('planilla')) return null;
    const destino = { cuentaId, empresaId };
    const origen = await configuracion.lector.obtener<string>('cultivos.jornales.origen', destino);
    if (origen !== 'planilla') return null;
    return configuracion.lector.obtener<string | null>('cultivos.jornales.origen_desde', destino);
  }
}
