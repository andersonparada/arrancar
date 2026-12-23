import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticaDelDescarte } from '../aplicacion/puertos/causa-propuesta-del-descarte.js';
import type { CausaPropuesta } from '../dominio/descarte.js';

export class PoliticaDelDescarteEnConfiguracion implements PoliticaDelDescarte {
  causaPropuesta({ cuentaId, empresaId }: Operador): Promise<CausaPropuesta> {
    const clave = 'inventarios.recepciones.causa_al_descartar_compra_anterior';
    return configuracion.lector.obtener<CausaPropuesta>(clave, { cuentaId, empresaId });
  }

  mesesParaPreguntar({ cuentaId, empresaId }: Operador): Promise<number> {
    const clave = 'inventarios.recepciones.meses_para_preguntar_saldo_inicial';
    return configuracion.lector.obtener<number>(clave, { cuentaId, empresaId });
  }
}
