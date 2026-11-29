import type {
  CausaDeDescarte,
  DecisionDeChequeAnulado,
  EstadoDeDecision,
  MedioDelPagoSustituto,
  NaturalezaDeDeuda,
} from './cheques-de-apertura-anulados.js';

/** Un cheque de apertura que Bancos anuló con inverso: lo que la bandeja necesita saber de él. */
export interface ChequeAnulado {
  movimientoId: string;
  inversoId: string;
  cuentaBancariaId: string;
  /** El número del cheque (la referencia del movimiento). */
  numeroDeCheque: string | null;
  fecha: string;
  montoCentavos: number;
  /** El beneficiario como se escribió al cargar el cheque. */
  beneficiario: string | null;
  fechaDelInverso: string;
}

/** La decisión que se guarda sobre un cheque anulado (las columnas de `cheques_de_apertura_anulados`). */
export interface DecisionDeCheque {
  id: string;
  movimientoId: string;
  inversoId: string;
  decision: DecisionDeChequeAnulado;
  causaDeDescarte: CausaDeDescarte | null;
  proveedorId: string | null;
  naturaleza: NaturalezaDeDeuda | null;
  documentoId: string | null;
  fecha: string;
  medioDePago: MedioDelPagoSustituto | null;
  movimientoDePagoId: string | null;
  moduloDelPago: string | null;
  documentoDelPagoId: string | null;
  motivo: string;
  estado: EstadoDeDecision;
  deshechaEn: Date | null;
  deshechaPor: string | null;
  motivoDeDeshacer: string | null;
}

/** Lo que trae una decisión antes de guardarse: el id y el estado los pone la base. */
export type DecisionNueva = Omit<DecisionDeCheque, 'id' | 'estado' | 'deshechaEn' | 'deshechaPor' | 'motivoDeDeshacer'>;
