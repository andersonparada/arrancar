import type { IngredienteAlMomento } from './tipos-de-mercaderia';
import type { CausaDeAnulacionDeFactura } from './tipos-de-venta-con-factura';
import type { MercaderiaDeAnulacion } from './tipos-de-mercaderia';

export interface ParteDeDevolucion {
  pagoId: string;
  devueltoCon:
    'efectivo' | 'mismo_cheque' | 'transferencia' | 'tarjeta' | 'cheque_de_la_empresa' | 'otro' | 'no_se_cobro';
  referencia?: string | null;
}

export interface DevolucionPedida {
  referencia: string | null;
  /** Solo en la venta sin caja y si algo se devolvió: es la única que pregunta quién recibió. */
  recibio?: string | null;
  /** Solo en la venta sin caja: con qué se regresó cada pago. */
  partes?: ParteDeDevolucion[];
}

export interface AnulacionPedida {
  motivo: string;
  autorizacionId: string;
  mercaderia: MercaderiaDeAnulacion | null;
  devolucion?: DevolucionPedida | null;
  autorizacionDeDevolucionId?: string | null;
  /** Solo en la venta con factura: por qué se anula y, si fue la SAT, qué día. */
  causa?: CausaDeAnulacionDeFactura;
  fechaDeAnulacionSat?: string | null;
}

export interface DatosParaAnularVenta {
  delPasado: boolean;
  /** Solo si su factura la emitió el certificador: anularla se pide y se espera a la SAT. */
  certificada?: { razonParaNo: string | null; avisos: string[] };
  faltaPermiso: boolean;
  necesitaTurno: boolean;
  cajaEncendida: boolean;
  turnoId: string | null;
  responsable: { id: string; nombre: string } | null;
  esDirecta: boolean;
  /** Lo que llevó lo hecho al momento que ya salió. */
  ingredientesAlMomento?: IngredienteAlMomento[];
  pideReferencia: boolean;
  devuelveCheque: boolean;
  conBancos: boolean;
  /** El efectivo guardado no cubre lo cobrado en efectivo de esta venta sin caja. */
  efectivoNoAlcanza?: boolean;
  pagos: {
    pagoId: string;
    esCheque: boolean;
    referencia: string | null;
    bancoDelCheque: string | null;
    medioId: string;
    medio: string;
    esEfectivo: boolean;
    monto: string;
    destino: 'deja_de_contar' | 'se_devuelve' | 'se_entrega';
  }[];
}
