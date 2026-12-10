import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticaDeAvisoDeCorte } from '../aplicacion/puertos/politica-de-aviso-de-corte.js';

/** Lo dice la variable `multimoneda.saldos_iniciales.avisar_corte_a_mitad_de_mes` de la empresa (o de la instalación). */
export class PoliticaDeAvisoDeCorteEnConfiguracion implements PoliticaDeAvisoDeCorte {
  avisaCorteQueNoEsFinDeMes({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('multimoneda.saldos_iniciales.avisar_corte_a_mitad_de_mes', {
      cuentaId,
      empresaId,
    });
  }
}
