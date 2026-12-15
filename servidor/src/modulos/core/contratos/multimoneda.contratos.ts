/**
 * Órdenes de `multimoneda` (ver `mediador.contratos.ts`; diseño en `docs/modulos/diseno-multimoneda.md` §9.1). Bancos,
 * Libro de compras y Cuentas por pagar la llaman antes de aceptar una moneda distinta del quetzal: si el módulo no está
 * activo en la cuenta, el mediador responde `ModuloNoDisponible` y solo aceptan GTQ.
 */

/** Una moneda extranjera que se puede usar: activa en el catálogo de la instalación. */
export interface MonedaDisponible {
  codigo: string;
  nombre: string;
  simbolo: string;
  decimales: number;
}

/** Una partida en moneda extranjera de la empresa, con sus hechos del mes (sin calcular el diferencial). */
export interface PartidaEnMonedaExtranjera {
  modulo: string;
  recurso: string;
  registroId: string;
  descripcion: string;
  /** Ruta de la pantalla del registro, para el enlace del reporte. */
  ruta: string | null;
  moneda: string;
  /** Solo las partidas monetarias se revalúan: anticipos, inventario y activos fijos quedan fuera. */
  monetaria: true;
  naturaleza: 'cuenta_bancaria' | 'cuenta_por_pagar' | 'saldo_a_favor' | 'conversion';
  sentido: 'activo' | 'pasivo';
  /** `fondo`: saldo con movimientos; `partida`: documento con liquidaciones; `realizado`: efecto puntual ya calculado. */
  forma: 'fondo' | 'partida' | 'realizado';
  /** Emisión, corte o apertura (`AAAA-MM-DD`). */
  fechaDeOrigen: string;
  valorOriginalEnQuetzalesCentavos: number;
  /** En la moneda de la partida, sin la retención. */
  montoOriginalCentavos: number;
  /** En moneda, al día anterior a `desde`. */
  saldoAlInicioCentavos: number;
  /** En moneda, a `hasta`. */
  saldoAlFinalCentavos: number;
  /** Fondo: suma con signo de los equivalentes en quetzales de los movimientos del mes. */
  movimientosEnQuetzalesCentavos?: number;
  liquidaciones?: {
    fecha: string;
    montoCentavos: number;
    enQuetzalesCentavos: number;
    /**
     * `anulacion`: el saldo pendiente de un documento anulado en el mes, liquidado al valor original proporcional (U-3 del
     * dictamen de Multimoneda); deshace el diferencial acumulado de los meses anteriores.
     */
    clase: 'pago' | 'nota' | 'ajuste' | 'apertura' | 'anulacion';
  }[];
  /** Realizado puntual (conversión), en quetzales con signo: positivo es ganancia. */
  diferencialCentavos?: number;
}

/** Una operación cuyo tipo de cambio es anterior a su fecha o difiere del vigente hoy para ella (§8.6). */
export interface OperacionConTipoPorRevisar {
  modulo: string;
  recurso: string;
  registroId: string;
  descripcion: string;
  ruta: string | null;
  moneda: string;
  fecha: string;
  fechaDelTipoDeCambio: string;
  /** El tipo con que se guardó la operación (texto decimal). */
  tipoDeCambio: string;
  montoEnMonedaCentavos: number;
  montoEnQuetzalesCentavos: number;
}

/**
 * Una partida monetaria del cierre cambiario con su diferencial, ya con el rol de cuenta que se ajusta (la cuenta bancaria o
 * proveedores) y su llave. `diferencialCentavos` va con signo (positivo es ganancia) y `realizado` separa lo cobrado o
 * pagado en el mes de lo que solo se revalúa al cierre (§8.5 del diseño).
 */
export interface LineaDeCierreCambiario {
  modulo: string;
  recurso: string;
  registroId: string;
  moneda: string;
  naturaleza: PartidaEnMonedaExtranjera['naturaleza'];
  /** La cuenta que se ajusta: `cuenta_bancaria`, `proveedores`… */
  rol: 'cuenta_bancaria' | 'proveedores' | 'cuentas_por_cobrar_otras';
  llave: string | null;
  cuentaBancariaId: string | null;
  proveedorId: string | null;
  realizado: boolean;
  diferencialCentavos: number;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /**
     * Se registró el cierre cambiario de un mes (fase MM-E: Multimoneda todavía no lo publica). Trae una línea por partida
     * monetaria con diferencial; Multimoneda no hace partidas, las hace Contabilidad.
     */
    'multimoneda.cierre_cambiario_registrado': {
      empresaId: string;
      cierreId: string;
      mes: string;
      fechaDeCorte: string;
      lineas: LineaDeCierreCambiario[];
    };
    /** Se anuló el cierre cambiario de un mes: Contabilidad deshace su partida. */
    'multimoneda.cierre_cambiario_anulado': {
      empresaId: string;
      cierreId: string;
      mes: string;
      fecha: string;
    };
  }
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    /** Las partidas en moneda extranjera de la empresa en el rango (el mes), con sus hechos. */
    'multimoneda.partidas_en_moneda_extranjera': {
      datos: { desde: string; hasta: string };
      respuesta: { partidas: PartidaEnMonedaExtranjera[] };
    };
    /** Operaciones con tipo anterior a su fecha o distinto del vigente (§8.6). */
    'multimoneda.operaciones_con_tipo_por_revisar': {
      datos: { desde: string; hasta: string };
      respuesta: { operaciones: OperacionConTipoPorRevisar[] };
    };
  }
  interface OrdenesEntreModulos {
    /** Las monedas activas del catálogo distintas de GTQ (sin lista por empresa en la versión 1). */
    'multimoneda.monedas_disponibles': {
      datos: Record<string, never>;
      respuesta: { monedas: MonedaDisponible[] };
    };
  }
}
