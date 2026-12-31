import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { LectorDePoliticaDeAjustes, PoliticaDeAjuste } from '../aplicacion/puertos/entorno-de-ajustes.js';

/** Lee `inventarios.ajustes.*` de la configuración (empresa, cuenta, instalación o el predeterminado). */
export class PoliticaDeAjustesEnConfiguracion implements LectorDePoliticaDeAjustes {
  constructor(readonly elDuenoPuedeSolo: (contexto: ContextoEmpresa) => Promise<boolean>) {}

  async paraEmpresa(contexto: ContextoEmpresa): Promise<PoliticaDeAjuste> {
    const { cuentaId, empresaId } = contexto;
    const destino = { cuentaId, empresaId };
    const { lector } = configuracion;
    return {
      requiereAprobacion: await lector.obtener<boolean>('inventarios.ajustes.requiere_aprobacion', destino),
      aprobarLoPropio: await lector.obtener<boolean>('inventarios.ajustes.aprobar_lo_propio', destino),
      destinoDelSobrante: await lector.obtener<string>('inventarios.ajustes.destino_del_sobrante', destino),
    };
  }
}
