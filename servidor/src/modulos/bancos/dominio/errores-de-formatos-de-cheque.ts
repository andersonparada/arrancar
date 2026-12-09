import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** Un campo visible que se sale del papel; solo se revisa al guardar una capa del formato. */
export class CampoFueraDelPapel extends DatoInvalido {
  readonly codigo = 'campo_fuera_del_papel';

  constructor(campos: string[]) {
    super(`Estos campos quedan fuera del papel: ${campos.join(', ')}.`, { campos });
  }
}
