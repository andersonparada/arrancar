import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { MedioDeRegreso } from '../../dominio/devolucion-de-venta-directa.js';

type Rango = { desde: string; hasta: string };

/** Un pago de una venta sin caja anulada, con lo que se dijo que se regresó. */
export interface VentaSinCajaAnulada {
  ventaId: string;
  fechaDeAnulacion: string;
  fechaDeVenta: string;
  numero: string;
  cliente: string;
  medio: string;
  montoCentavos: number;
  devueltoCon: MedioDeRegreso;
  vendio: string | null;
  anulo: string | null;
  autorizo: string | null;
  /** La autorizó quien la anuló. */
  autoaprobada: boolean;
}

export type TipoDeRegistroTardio =
  | 'recibo'
  | 'recibo_anulado'
  | 'venta'
  | 'devolucion'
  | 'deposito'
  | 'deposito_anulado'
  | 'salida'
  | 'salida_anulada'
  | 'entrada'
  | 'entrada_anulada'
  | TipoDeRegistroDeAjuste;

type TipoDeAjuste = 'faltante' | 'sobrante' | 'saldo_inicial' | 'dinero_del_dueno';
type TipoDeRegistroDeAjuste = TipoDeAjuste | `${TipoDeAjuste}_anulado`;

/** Algo con fecha hasta el corte que se anotó después de él: cambia un saldo ya revisado. */
export interface RegistroTardio {
  fecha: string;
  registradoEl: string;
  tipo: TipoDeRegistroTardio;
  documento: string | null;
  /** Con signo: lo que sube o baja el dinero guardado. */
  montoCentavos: number;
  persona: string | null;
}

export interface FaltantesDeUnaPersona {
  persona: string | null;
  cantidad: number;
  centavos: number;
}

/** Lo que salió del dinero guardado al depositar en el período. */
export interface SalidaAlDepositar {
  salioCentavos: number;
  depositadoCentavos: number;
  faltanteCentavos: number;
  sobranteCentavos: number;
}

/** Lo que el dueño revisa aparte en «Cobrado sin caja ni banco» (CXC-DG, apartados 4 y 5). */
export interface ConsultasDeLaRevisionDeDirectos {
  /** Las anuladas en el período, también las hechas ese mismo día; solo lo que ve quien pide. */
  ventasAnuladas(rango: Rango): Promise<VentaSinCajaAnulada[]>;
  registradoDespuesDelCorte(corte: string): Promise<RegistroTardio[]>;
  /** Acumulados hasta el corte, por quien registró el depósito. */
  faltantesPorPersona(corte: string): Promise<FaltantesDeUnaPersona[]>;
  salidaAlDepositar(rango: Rango): Promise<SalidaAlDepositar>;
}

export interface LibroDeVentasDeLaCuenta {
  estaActivo(operador: Operador): Promise<boolean>;
}
