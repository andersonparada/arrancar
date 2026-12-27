import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { CausaPropuesta } from '../../dominio/descarte.js';
import type { CausaDeRestoPropuesta } from '../../dominio/resto.js';

/** Lo que la empresa configuró para descartar una compra (INV-5d). */
export interface PoliticaDelDescarte {
  /** `inventarios.recepciones.causa_al_descartar_compra_anterior`. */
  causaPropuesta(operador: Operador): Promise<CausaPropuesta>;
  /** `inventarios.recepciones.meses_para_preguntar_saldo_inicial`. */
  mesesParaPreguntar(operador: Operador): Promise<number>;
  /** `inventarios.recepciones.causa_del_resto`: la causa marcada al descartar un resto (INV-5f). */
  causaDelResto(operador: Operador): Promise<CausaDeRestoPropuesta>;
}
