import { DatoInvalido } from '../../../core/compartido/dominio/errores.js';

/** El XML no tiene la forma de la tabla de estructura, o un dato trae un carácter que XML no admite. */
export class XmlDeDteNoValido extends DatoInvalido {
  readonly codigo = 'xml_de_dte_no_valido';
}
