/** Quien autorizó algo de lo que se pagó, con lo que ayuda a ver si era de verdad otra persona. */
export interface AutorizacionDelPago {
  por: 'liberacion' | 'cambio_de_entrega';
  nombre: string | null;
  /** `AAAA-MM-DD` en que se creó su usuario. */
  usuarioDesde: string | null;
  /** El instante (ISO, UTC) en que autorizó. */
  autorizadaEl: string;
  /** `AAAA-MM-DD` del último cambio de contraseña hasta que autorizó; nulo si no consta. */
  ultimoCambioDeContrasena: string | null;
  /** Otra persona le puso la contraseña en los 30 días anteriores (R14). */
  contrasenaPuestaPorOtro: boolean;
}

export interface SenalesDelPago {
  registroLaOrden: string | null;
  pagadoPor: string | null;
  autorizaciones: AutorizacionDelPago[];
}

/** Lo que la ficha de un pago de embargo muestra de quiénes lo hicieron posible (§43.16, paso 6b). */
export interface LectorDeSenalesDelPago {
  de(pagoId: string): Promise<SenalesDelPago>;
}
