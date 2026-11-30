/** Lo que dicen los dos eventos de la bandeja de cheques de apertura anulados. */
export interface DatosDeChequeAnuladoEnElEvento {
  empresaId: string;
  /** La cuenta dueña de la empresa y quien decidió o deshizo. */
  cuentaId: string;
  usuarioId: string;
  movimientoId: string;
  inversoId: string;
  decision: 'reconocida' | 'descartada';
  causa: 'ya_pagada' | 'pagada_antes_del_corte' | 'no_se_debe' | 'prescrita' | null;
  proveedorId: string | null;
  naturaleza: 'proveedor' | 'acreedor_vario' | 'remuneracion' | 'socio' | null;
  documentoId: string | null;
  fecha: string;
  montoCentavos: number;
  medio: 'cuenta_bancaria' | 'efectivo' | null;
  movimientoDePagoId: string | null;
  moduloDelPago: string | null;
  documentoDelPagoId: string | null;
}
