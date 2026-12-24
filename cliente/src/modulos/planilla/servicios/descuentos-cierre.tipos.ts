import type { ConstanciaDeEntrega } from './pagos.tipos';

/** Un saldo que se perdonó, como lo manda el servidor; las anuladas también llegan. */
export interface Condonacion {
  id: string;
  descuentoId: string;
  origen: 'terminar' | 'anular' | 'corregir';
  fecha: string;
  monto: string | null;
  motivo: string;
  tratamiento: 'ingreso_afecto_en_planilla' | 'solo_avisar';
  estado: 'vigente' | 'anulada';
  /** Solo en una anulada: cuándo, por qué y quién; `en` es el momento exacto. */
  anulacion?: { fecha: string; motivo: string; por: string | null; en: string } | null;
}

export type DineroDeLaCaja = 'no_salio' | 'a_otra_persona';

/** El anticipo que sí se entregó, cuando el dinero salió a otra persona. */
export interface DatosDeAnticipoCorrecto {
  trabajadorId: string;
  monto: string;
  pagador: string;
  constancia: ConstanciaDeEntrega;
  fecha: string | null;
  cuota: string | null;
  autorizacionEscrita: boolean;
}

export interface DatosDeAnulacion {
  motivo: string;
  /** En una deuda o un anticipo: si se registró por error o se le perdona. */
  causa?: 'registro_por_error' | 'condonacion';
  dineroDeLaCaja?: DineroDeLaCaja;
  correcto?: DatosDeAnticipoCorrecto;
}

/** Pagar por Bancos un reintegro que quedó «por pagar». */
export interface DatosDePagoDeReintegro {
  forma: 'transferencia' | 'cheque';
  fecha: string | null;
  cuentaBancariaId?: string;
  chequeraId?: string;
  referencia?: string;
}
