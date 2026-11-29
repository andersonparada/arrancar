import type { TipoDeDocumento } from './tipos';

export type NaturalezaDeDeuda = 'proveedor' | 'acreedor_vario' | 'remuneracion' | 'socio';
export type CausaDeDescarte = 'ya_pagada' | 'pagada_antes_del_corte' | 'no_se_debe' | 'prescrita';
export type MedioDelPagoSustituto = 'cuenta_bancaria' | 'efectivo';

/** Un cheque de la carga inicial que se anuló; el dinero viaja como texto. */
export interface ChequeAnulado {
  movimientoId: string;
  inversoId: string;
  cuentaBancariaId: string;
  numeroDeCheque: string | null;
  fecha: string;
  monto: string;
  beneficiario: string | null;
  fechaDelInverso: string;
}

export interface ChequePendiente extends ChequeAnulado {
  pagosQueLoRefieren: Array<{ pagoId: string; numero: string }>;
}

export interface DecisionDeCheque {
  id: string;
  cheque: ChequeAnulado;
  decision: 'reconocida' | 'descartada';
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
  estado: 'vigente' | 'deshecha';
  /** Lo que no bloquea pero conviene saber; solo viene al decidir. */
  avisos: string[];
}

export interface BandejaDeChequesAnulados {
  pendientes: ChequePendiente[];
  decididas: DecisionDeCheque[];
}

export interface PagoSustitutoPosible {
  movimientoId: string;
  tipo: 'cheque' | 'debito';
  numero: string | null;
  fecha: string;
  monto: string;
  beneficiario: string | null;
  cuentaBancariaId: string;
  delMismoBeneficiario: boolean;
}

export interface PeticionDeReconocer {
  proveedorId: string;
  naturaleza: NaturalezaDeDeuda;
  tipo?: TipoDeDocumento;
  numero?: string | null;
  observaciones?: string | null;
}

export interface PeticionDeDescarte {
  causa: CausaDeDescarte;
  motivo: string;
  medio?: MedioDelPagoSustituto;
  movimientoDePagoId?: string;
  moduloDelPago?: string;
  documentoDelPagoId?: string;
  proveedorId?: string;
  naturaleza?: NaturalezaDeDeuda;
  fecha?: string;
}

export interface ProveedorElegible {
  id: string;
  nombre: string;
  activo: boolean;
}
