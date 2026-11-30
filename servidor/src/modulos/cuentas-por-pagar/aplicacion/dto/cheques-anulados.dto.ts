import type {
  CausaDeDescarte,
  DecisionDeChequeAnulado,
  EstadoDeDecision,
  MedioDelPagoSustituto,
  NaturalezaDeDeuda,
} from '../../dominio/cheques-de-apertura-anulados.js';
import type { PagoSustitutoPosible } from '../puertos/puertos-de-cheques-anulados.js';

/** El cheque de apertura anulado; el dinero viaja como texto con dos decimales. */
export interface ChequeAnuladoDto {
  movimientoId: string;
  inversoId: string;
  cuentaBancariaId: string;
  numeroDeCheque: string | null;
  fecha: string;
  monto: string;
  beneficiario: string | null;
  fechaDelInverso: string;
}

export interface ChequePendienteDto extends ChequeAnuladoDto {
  pagosQueLoRefieren: Array<{ pagoId: string; numero: string }>;
}

export interface DecisionDeChequeDto {
  id: string;
  cheque: ChequeAnuladoDto;
  decision: DecisionDeChequeAnulado;
  causaDeDescarte: CausaDeDescarte | null;
  proveedorId: string | null;
  proveedorNombre: string | null;
  naturaleza: NaturalezaDeDeuda | null;
  documentoId: string | null;
  fecha: string;
  medioDePago: MedioDelPagoSustituto | null;
  movimientoDePagoId: string | null;
  moduloDelPago: string | null;
  documentoDelPagoId: string | null;
  motivo: string;
  estado: EstadoDeDecision;
  deshechaEn: string | null;
  motivoDeDeshacer: string | null;
  /** Lo que no bloquea pero conviene saber; solo viene al decidir. */
  avisos: string[];
}

export interface BandejaDeChequesAnuladosDto {
  pendientes: ChequePendienteDto[];
  decididas: DecisionDeChequeDto[];
}

export interface PagoSustitutoPosibleDto extends Omit<PagoSustitutoPosible, 'montoCentavos'> {
  monto: string;
}
