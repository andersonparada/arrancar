import { DatoInvalido } from '../../../core/compartido/dominio/errores.js';

export type CodigoDeProblema =
  | 'documento_no_valido'
  | 'tipo_de_dte_no_admitido'
  | 'regimen_no_coincide'
  | 'receptor_no_valido'
  | 'consumidor_final_no_admitido'
  | 'linea_no_facturable'
  | 'falta_la_base_legal_de_la_exencion';

/** Un problema de un campo del documento, para señalarlo antes de guardar la venta. */
export interface ProblemaDeDocumento {
  codigo: CodigoDeProblema;
  campo: string;
  mensaje: string;
}

/** Lleva el código del primer problema y todos en `detalles`. */
export class DocumentoNoFacturable extends DatoInvalido {
  readonly codigo: CodigoDeProblema;

  constructor(problemas: readonly ProblemaDeDocumento[]) {
    super(problemas[0]!.mensaje, problemas);
    this.codigo = problemas[0]!.codigo;
  }
}

export const problema = (codigo: CodigoDeProblema, campo: string, mensaje: string): ProblemaDeDocumento => ({
  codigo,
  campo,
  mensaje,
});
