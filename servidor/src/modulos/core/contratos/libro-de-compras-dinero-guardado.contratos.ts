/**
 * «Compras ya pagadas» con el dinero guardado de las ventas (LC-DP-9). El Libro de compras ordena la salida, la entrada y
 * sus reversas dentro de la transacción del pago: si no se puede, no queda nada. Dinero en centavos de quetzal.
 */

export interface GuardadoDeLaEmpresa {
  /** Hubo algún movimiento del dinero guardado hasta esa fecha, y no es anterior a su saldo inicial. */
  llevaDineroGuardado: boolean;
  conCajasDeTurno: boolean;
  /** Esa fecha es anterior al conteo que fijó el saldo inicial: el dinero de ese día ya quedó contado. */
  antesDelPrimerConteo: boolean;
}

export interface SalidaParaCompra {
  pagoDeCompraId: string;
  /** El día real del pago. */
  fecha: string;
  montoCentavos: number;
  entregadoA: string;
  motivo: string;
  /** Al corregir: el pago anterior, cuya salida no cuenta para el saldo. */
  reemplazaAPagoId?: string | undefined;
  /** Al corregir: la reversa del anterior fue a hoy, así que esta salida también. */
  causaDeHoy?: CausaDeFechaDeHoy | null | undefined;
}

/** La vista previa: lo que las filas anteriores de una tanda ya tomaron. */
export interface RevisionDeSalidaParaCompra extends Omit<SalidaParaCompra, 'pagoDeCompraId'> {
  apartadoCentavos: number;
}

/** Por qué el dinero no se movió con su día real sino con el de hoy. */
export type CausaDeFechaDeHoy = 'dia_contado' | 'mes_cerrado';

export interface DineroMovidoPorCompra {
  causa: CausaDeFechaDeHoy | null;
  /** Hay un faltante ajustado desde el día real: pudo ser este pago. */
  faltanteAjustado: boolean;
  /** Avisos de conteos ya ajustados, ya escritos. */
  avisos: string[];
}

export interface EntradaPorCompra {
  pagoDeCompraId: string;
  fecha: string;
  montoCentavos: number;
  motivo: string;
  /** Al corregir: la reversa de la anterior fue a hoy, así que esta entrada también. */
  causaDeHoy?: CausaDeFechaDeHoy | null | undefined;
}

export interface ReversaDePagoDeCompra {
  pagoDeCompraId: string;
  motivo: string;
  /** Al corregir: el día real del pago nuevo que también moverá el dinero. */
  fechaDelReemplazo?: string | undefined;
}

export interface ReversaDeMovimientoDeCompra {
  /** Al corregir: las dos fechas van juntas a hoy; el movimiento nuevo recibe esta causa. */
  causaDeHoy: CausaDeFechaDeHoy | null;
  /** Hay un sobrante ajustado desde el día de la salida. */
  sobranteAjustado: boolean;
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    'cuentas-por-cobrar.guardado_de_la_empresa': { datos: { fecha: string }; respuesta: GuardadoDeLaEmpresa | null };
  }
  interface OrdenesEntreModulos {
    'cuentas-por-cobrar.sacar_para_compra': { datos: SalidaParaCompra; respuesta: DineroMovidoPorCompra };
    'cuentas-por-cobrar.revisar_salida_para_compra': {
      datos: RevisionDeSalidaParaCompra;
      respuesta: DineroMovidoPorCompra;
    };
    'cuentas-por-cobrar.devolver_de_compra': { datos: ReversaDePagoDeCompra; respuesta: ReversaDeMovimientoDeCompra };
    'cuentas-por-cobrar.entrar_de_compra': { datos: EntradaPorCompra; respuesta: DineroMovidoPorCompra };
    'cuentas-por-cobrar.anular_entrada_de_compra': {
      datos: ReversaDePagoDeCompra;
      respuesta: ReversaDeMovimientoDeCompra;
    };
  }
}

export {};
