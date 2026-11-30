import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type {
  CausaDeDescarte,
  DecisionDeChequeAnulado,
  MedioDelPagoSustituto,
  NaturalezaDeDeuda,
} from './cheques-de-apertura-anulados.js';

export interface DatosDeChequeAnuladoDecidido {
  empresaId: string;
  cuentaId: string;
  usuarioId: string;
  movimientoId: string;
  inversoId: string;
  decision: DecisionDeChequeAnulado;
  causa: CausaDeDescarte | null;
  proveedorId: string | null;
  naturaleza: NaturalezaDeDeuda | null;
  documentoId: string | null;
  fecha: string;
  montoCentavos: number;
  medio: MedioDelPagoSustituto | null;
  movimientoDePagoId: string | null;
  moduloDelPago: string | null;
  documentoDelPagoId: string | null;
}

/** Se decidió qué hacer con un cheque de apertura anulado: Contabilidad completa la contrapartida del inverso. */
export class ChequeDeAperturaAnuladoDecidido extends EventoDominio<DatosDeChequeAnuladoDecidido> {
  readonly nombre = 'cuentas-por-pagar.cheque_de_apertura_anulado_decidido';

  constructor(datos: DatosDeChequeAnuladoDecidido) {
    super(datos);
  }
}

export interface DatosDeChequeAnuladoDeshecho extends DatosDeChequeAnuladoDecidido {
  motivo: string;
}

/** Se deshizo la decisión: Contabilidad reversa lo que había asentado. */
export class ChequeDeAperturaAnuladoDeshecho extends EventoDominio<DatosDeChequeAnuladoDeshecho> {
  readonly nombre = 'cuentas-por-pagar.cheque_de_apertura_anulado_deshecho';

  constructor(datos: DatosDeChequeAnuladoDeshecho) {
    super(datos);
  }
}
