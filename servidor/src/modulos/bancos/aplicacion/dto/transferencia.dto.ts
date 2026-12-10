import type { AvisoDeBancos } from '../../../core/contratos/bancos.contratos.js';

/** Transferencia tal como la ve el usuario en pantalla, con el nombre de sus dos cuentas y sus dos notas. */
export interface TransferenciaDto {
  id: string;
  cuentaOrigenId: string;
  cuentaOrigenNombre: string | null;
  cuentaDestinoId: string;
  cuentaDestinoNombre: string | null;
  fecha: string;
  /** Lo que sale de la cuenta origen, en su moneda. */
  monto: string;
  /** La moneda de cada cuenta; si son distintas, la transferencia es una conversión de divisas. */
  monedaOrigen: string;
  monedaDestino: string;
  /** Lo que entró a la cuenta destino, en su moneda (igual a `monto` si las monedas son iguales). */
  montoDestino: string;
  /** Equivalente de la pata destino menos el de la origen, en quetzales: positivo es ganancia. */
  diferencialEnQuetzales: string;
  referencia: string | null;
  observaciones: string | null;
  /** El concepto de la pata de la cuenta monetaria al pagar una tarjeta o recibir un adelanto; nulo en las demás. */
  conceptoId: string | null;
  anuladaEn: string | null;
  motivoDeAnulacion: string | null;
  movimientoOrigenId: string;
  movimientoDestinoId: string;
  /** Número correlativo de la transferencia (sus dos notas no llevan número propio); `null` solo en datos anteriores a la numeración. */
  numero: number | null;
  /** Año del correlativo si la empresa lo reinicia cada año; 0 si no (lo normal). */
  anioDeNumero: number;
  /** La conciliación donde quedó marcada cada nota; `null` si sigue pendiente. */
  conciliacionOrigenId: string | null;
  conciliacionDestinoId: string | null;
  /** Lo calcula el servidor (ver `accionesDeTransferencia`): si se puede anular con sus dos inversos. */
  puedeAnular: boolean;
  /** Lo calcula el servidor: si se puede eliminar de verdad (sus dos notas están limpias). */
  puedeEliminar: boolean;
}

/** Lo que se recibe para registrar una transferencia, ya validado en su forma. */
export type SolicitudDeTransferencia = Omit<
  TransferenciaDto,
  | 'id'
  | 'monedaOrigen'
  | 'monedaDestino'
  | 'montoDestino'
  | 'diferencialEnQuetzales'
  | 'conceptoId'
  | 'cuentaOrigenNombre'
  | 'cuentaDestinoNombre'
  | 'anuladaEn'
  | 'motivoDeAnulacion'
  | 'movimientoOrigenId'
  | 'movimientoDestinoId'
  | 'numero'
  | 'anioDeNumero'
  | 'conciliacionOrigenId'
  | 'conciliacionDestinoId'
  | 'puedeAnular'
  | 'puedeEliminar'
> & {
  /** Solo si una de las dos cuentas es tarjeta: el concepto de la pata de la cuenta monetaria (sin elegir, el propuesto). */
  conceptoId?: string | null;
  /** Solo lo pasa la aprobación de una solicitud (nunca la API): ya pasó por el evaluador, no vuelve a evaluarse. */
  desdeSolicitud?: boolean;
  /** Obligatorio si las dos cuentas son de monedas distintas: lo que entró a la cuenta destino, en su moneda. */
  montoDestino?: string | null;
  /** Acepta el tipo de cambio anterior a la fecha si falta su publicación. */
  confirmarTipoAnterior?: boolean;
  /** Acepta que lo escrito se aleje más del 2 % de la referencia del día. */
  confirmarDiferencia?: boolean;
};

/** La transferencia registrada; `avisos` solo viene si hay alguno que no bloquea (un adelanto pasa el límite de la tarjeta). */
export type TransferenciaRegistradaDto = TransferenciaDto & { avisos?: AvisoDeBancos[] };

/** Qué transferencias listar: de una cuenta (como origen o como destino) y entre dos fechas (incluidas); incluye anuladas. */
export interface FiltroDeTransferencias {
  cuentaBancariaId?: string;
  desde?: string;
  hasta?: string;
}
