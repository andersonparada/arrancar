/** Con qué documento se cobra el interés y qué se le exige al que se liga (Ley del IVA, arts. 17 y 29). */
import { DocumentoDeInteresInvalido } from './errores-de-intereses.js';
import { sumarMeses } from './fechas.js';

export type DocumentoSugerido = 'nota_de_debito' | 'factura' | 'factura_pequeno_contribuyente' | 'comprobante';

/** La nota de débito se registra dentro de los dos meses de la factura; después, el comprador pierde el crédito. */
const MESES_DE_LA_NOTA = 2;

export interface CargoQueSeCobra {
  id: string;
  emision: string;
  /** Venta de control, sin factura. */
  deControl: boolean;
}

export function documentoSugerido(
  cargos: readonly CargoQueSeCobra[],
  { fecha, pequeno }: { fecha: string; pequeno: boolean },
): DocumentoSugerido {
  if (cargos.every((cargo) => cargo.deControl)) return 'comprobante';
  if (pequeno) return 'factura_pequeno_contribuyente';
  const [unico] = cargos;
  const aTiempo = cargos.length === 1 && unico !== undefined && fecha <= sumarMeses(unico.emision, MESES_DE_LA_NOTA);
  return aTiempo ? 'nota_de_debito' : 'factura';
}

export interface DocumentoQueSeLiga {
  tipo: string;
  fechaEmision: string;
  totalCentavos: number;
  /** El cargo que corrige, si es una nota de débito. */
  documentoAfectadoId: string | null;
}

function exigirNotaDeDebito(documento: DocumentoQueSeLiga, cargos: readonly CargoQueSeCobra[]): void {
  const [cargo] = cargos;
  if (cargos.length !== 1 || cargo?.id !== documento.documentoAfectadoId) {
    throw new DocumentoDeInteresInvalido(
      'La nota de débito cobra el interés de la factura que corrige y de ninguna otra; para varias, haga una factura.',
    );
  }
  if (documento.fechaEmision > sumarMeses(cargo.emision, MESES_DE_LA_NOTA)) {
    throw new DocumentoDeInteresInvalido(
      'Pasaron más de dos meses de la factura: cobre el interés con una factura nueva, no con nota de débito.',
    );
  }
}

/** @throws DocumentoDeInteresInvalido si las fechas, los importes o el tipo no cuadran. */
export function validarDocumentoDeInteres(
  documento: DocumentoQueSeLiga,
  cargos: readonly CargoQueSeCobra[],
  importes: readonly number[],
): void {
  const total = importes.reduce((suma, importe) => suma + importe, 0);
  if (total !== documento.totalCentavos) {
    throw new DocumentoDeInteresInvalido('El total del documento debe ser igual al interés que se cobra con él.');
  }
  if (cargos.some((cargo) => documento.fechaEmision < cargo.emision)) {
    throw new DocumentoDeInteresInvalido('El documento del interés no puede ser anterior a la venta que lo genera.');
  }
  if (documento.tipo === 'nota_de_debito') exigirNotaDeDebito(documento, cargos);
}
