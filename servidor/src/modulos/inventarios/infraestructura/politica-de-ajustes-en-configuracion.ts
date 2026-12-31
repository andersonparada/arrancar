import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { LectorDePoliticaDeAjustes, PoliticaDeAjuste } from '../aplicacion/puertos/entorno-de-ajustes.js';

/** Lee `inventarios.ajustes.*` de la configuración (empresa, cuenta, instalación o el predeterminado). */
export class PoliticaDeAjustesEnConfiguracion implements LectorDePoliticaDeAjustes {
  constructor(private readonly puedeAprobarSusPerdidas: (operador: Operador) => Promise<boolean>) {}

  async paraEmpresa(operador: Operador): Promise<PoliticaDeAjuste> {
    const { cuentaId, empresaId } = operador;
    const destino = { cuentaId, empresaId };
    const { lector } = configuracion;
    return {
      requiereAprobacion: await lector.obtener<boolean>('inventarios.ajustes.requiere_aprobacion', destino),
      aprobarLoPropio: await lector.obtener<boolean>('inventarios.ajustes.aprobar_lo_propio', destino),
      aprobarSusPerdidas: await this.puedeAprobarSusPerdidas(operador),
      destinoDelSobrante: await lector.obtener<string>('inventarios.ajustes.destino_del_sobrante', destino),
    };
  }
}
