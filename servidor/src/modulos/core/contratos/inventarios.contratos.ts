/**
 * Eventos de `inventarios` (ver `docs/modulos/diseno-inventarios.md` §9), de después de confirmar, para la futura
 * Contabilidad y quien quiera escucharlos. El dinero va en centavos enteros (quetzales) y las cantidades como texto con
 * 4 decimales en la unidad base del artículo. Los de este paso: recepciones, devoluciones, rebajas, entradas manuales,
 * salidas por consumo, salidas especiales, ajustes aprobados, traslados, anulaciones, recálculos y cierres de mes.
 */
type TipoDeInventario = string;

interface RenglonDeEvento {
  movimientoId: string;
  articuloId: string;
  tipoDeInventario: TipoDeInventario;
  cantidad: string;
  costoCentavos: number;
  /** La línea del Libro de compras de donde viene (recepciones, devoluciones y rebajas). */
  lineaDeCompraId?: string | null;
}

interface DatosComunes {
  empresaId: string;
  documentoId: string;
  clase: string;
  numero: number;
  fecha: string;
  /** Nula en la rebaja de costo, que es de solo valor. */
  bodegaId: string | null;
  renglones: RenglonDeEvento[];
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /**
     * Entró mercadería: una recepción de una factura del libro (`documentoDeCompraId` y `causa = 'compra'`) o una
     * entrada manual.
     */
    'inventarios.entrada_registrada': DatosComunes & {
      documentoDeCompraId: string | null;
      causa: string;
      /** Con `donacion_recibida`: el costo escrito, que Contabilidad abona a ingresos (V-10). */
      valorRazonableCentavos: number | null;
    };
    /** Se devolvió mercadería al proveedor, respaldada por una nota de crédito del libro. */
    'inventarios.devolucion_a_proveedor': DatosComunes & {
      documentoDeCompraId: string;
      /** Las entradas de recepciones de las que sale la mercadería devuelta. */
      entradasDevueltas: string[];
    };
    /**
     * Cambió el costo de entradas ya recibidas: una nota de crédito lo rebajó (`clase = 'rebaja_de_costo'`) o un costo
     * adicional lo subió (`clase = 'costo_adicional'`: flete, DAI). `absorbidoCentavos` es lo que cambia el valor de la
     * existencia y `aResultadosCentavos` lo que va a resultados (costo de ventas o gasto de lo ya salido); los dos con
     * signo: en negativo la rebaja, en positivo el costo adicional. El origen es la factura del libro (la nota, o la
     * línea del flete) o, en un costo adicional sin factura, el soporte escrito.
     */
    'inventarios.costo_ajustado': DatosComunes & {
      documentoDeCompraId: string | null;
      soporte: string | null;
      /** Si el ajuste lo ordenó otro módulo (el cierre de un ciclo), quién: ese módulo lo contabiliza, no el evento. */
      moduloDeOrigen: string | null;
      repartos: { movimientoDeEntradaId: string; absorbidoCentavos: number; aResultadosCentavos: number }[];
    };
    /** Salió mercadería por consumo, con su destino. */
    'inventarios.salida_registrada': DatosComunes & {
      destino: string;
      conceptoDeGastoId: string | null;
      localidadId: string | null;
      departamentoId: string | null;
      activoFijoId: string | null;
    };
    /**
     * Salió mercadería sin venderse ni consumirse: retiro del dueño, donación o muestra (§6.6). Contabilidad lleva el
     * costo a donde corresponda; `requiereFactura` dice si el hecho genera IVA y la FEL es la que la empresa emitió afuera.
     */
    'inventarios.salida_especial': DatosComunes & {
      causa: string;
      requiereFactura: boolean;
      serieFel: string | null;
      numeroFel: string | null;
      autorizacionFel: string | null;
    };
    /**
     * Se aprobó un ajuste de faltantes y sobrantes (§6.9). Cada renglón lleva su causa y si exige factura. En los
     * sobrantes, `destinoDelSobrante` (la variable de la empresa); en un `error_de_registro` (V-6), la salida que corrige y
     * su destino original para que Contabilidad lo **revierta**, y **no** `destinoDelSobrante`: no va a otros ingresos.
     */
    'inventarios.ajuste_aprobado': Omit<DatosComunes, 'renglones'> & {
      ajusteId: string;
      numeroDeAjuste: number;
      renglones: (RenglonDeEvento & {
        causa: string;
        requiereFactura: boolean;
        destinoDelSobrante: string | null;
        movimientoDeOrigenId: string | null;
        destinoOriginal: DestinoOriginalDeLaSalida | null;
      })[];
    };
    /**
     * Salió mercadería de una bodega hacia otra de la misma empresa, o llegó a ella. Informativo y **sin dinero**: el
     * traslado es neutro para el costeo (no cambia el costo ni el valor del artículo). `documentoId` es el de la salida;
     * `enTransito` si salió y todavía no se recibió; `recibido` si ya entró al destino (el traslado sin tránsito nace
     * recibido).
     */
    'inventarios.traslado_registrado': {
      empresaId: string;
      documentoId: string;
      numero: number;
      fecha: string;
      bodegaDeOrigenId: string;
      bodegaDeDestinoId: string;
      enTransito: boolean;
      recibido: boolean;
      renglones: { articuloId: string; tipoDeInventario: TipoDeInventario; cantidad: string }[];
    };
    /** Se anuló un documento (Contabilidad revierte lo suyo). */
    'inventarios.documento_anulado': { empresaId: string; documentoId: string; clase: string; numero: number };
    /** El costo de salidas anteriores cambió por un movimiento con fecha anterior o una anulación. */
    'inventarios.costo_recalculado': {
      empresaId: string;
      causa: string;
      /** El documento que lo causó; nulo en un cambio de método (`causa: 'cambio_de_metodo'`). */
      documentoId: string | null;
      diferencias: { movimientoId: string; documentoId: string; diferenciaCentavos: number }[];
      repartos: {
        documentoId: string;
        movimientoDeEntradaId: string;
        diferenciaAbsorbidoCentavos: number;
        diferenciaAResultadosCentavos: number;
      }[];
    };
    /**
     * La SAT autorizó otro método de costeo (ISR art. 41, V-1). Rige desde `desde` (1 de enero del año siguiente a la
     * autorización). Sin ajuste de valor (P-1 = a): la existencia pasa con el mismo valor y el contador hace el ajuste
     * que diga la resolución en Contabilidad. `recalculado` es verdadero si ya había movimientos desde `desde` y se
     * costearon de nuevo (llegará también `costo_recalculado` si alguna salida cambió).
     */
    'inventarios.metodo_cambiado': {
      empresaId: string;
      metodoDeCosteoId: string;
      metodo: 'promedio_ponderado' | 'peps';
      metodoAnterior: 'promedio_ponderado' | 'peps';
      desde: string;
      autorizacionSatNumero: string;
      autorizacionSatFecha: string;
      recalculado: boolean;
    };
    /**
     * Se cerró un mes del inventario: sus existencias valuadas quedaron congeladas. Contabilidad puede cuadrar contra
     * `valorTotalCentavos` y `porTipo` (centavos de quetzal). `periodo` es `aaaa-mm-01`.
     */
    'inventarios.mes_cerrado': DatosDelMes;
    /** Se reabrió el último mes cerrado (con motivo): la foto del mes dejó de valer. */
    'inventarios.mes_reabierto': DatosDelMes;
    /**
     * Se registró una estimación de deterioro a valor neto realizable (INV-P10): no mueve el kardex ni el costo fiscal.
     * `noDeducible` siempre es `true` (no es gasto deducible del ISR mientras no se materialice).
     */
    'inventarios.deterioro_registrado': DatosDeDeterioro;
    /** Se registró una reversión de la estimación de deterioro. */
    'inventarios.deterioro_revertido': DatosDeDeterioro;
    /** Se anuló un deterioro o una reversión (Contabilidad revierte lo suyo). `clase` dice cuál era. */
    'inventarios.deterioro_anulado': DatosDeDeterioro & { clase: 'deterioro' | 'reversion' };
  }
}

/** Una estimación de deterioro: monto en centavos de quetzal. */
interface DatosDeDeterioro {
  empresaId: string;
  deterioroId: string;
  numero: number;
  fecha: string;
  articuloId: string;
  montoCentavos: number;
  noDeducible: true;
}

/** A dónde había ido la salida que un error de registro corrige, para que quien contabilizó la salida la revierta (V-6). */
interface DestinoOriginalDeLaSalida {
  documentoId: string;
  /** `salida_por_consumo`, `salida_especial` o `ajuste` (un faltante). */
  clase: string;
  destino: string | null;
  conceptoDeGastoId: string | null;
  localidadId: string | null;
  departamentoId: string | null;
  activoFijoId: string | null;
}

/** Un mes del inventario con su valor y el valor por tipo de inventario. */
interface DatosDelMes {
  empresaId: string;
  periodo: string;
  valorTotalCentavos: number;
  porTipo: { tipoDeInventario: TipoDeInventario; valorCentavos: number }[];
}

/** Un hallazgo que otro módulo reporta al revisar el cierre de un mes del inventario. */
export interface HallazgoDeOtroModuloEnElCierre {
  /** Código propio del módulo que lo dice. */
  codigo: string;
  /** `bloquea` impide cerrar el mes; `aviso` solo informa. */
  nivel: 'bloquea' | 'aviso';
  /** Texto final, ya armado por el módulo. */
  mensaje: string;
}

/** El documento de otro módulo (la venta, o su línea en una descarga posterior) que ordena un documento de Inventarios. */
export interface OrigenDeOrdenDeInventarios {
  modulo: string;
  documentoId: string;
}

/** Un renglón de una orden: la cantidad va como texto en la unidad escrita (la base si no se indica). */
export interface RenglonDeOrdenDeInventarios {
  articuloId: string;
  loteId?: string | null;
  cantidad: string;
  unidadId?: string | null;
}

/** Lo que costó cada renglón, en el mismo orden en que se pidió; en centavos enteros, siempre en positivo. */
export interface CostoDeRenglonDeOrden {
  articuloId: string;
  movimientoId: string;
  costoCentavos: number;
}

/** El documento que dejó una orden: su costo (el cajero no lo ve, §14.1 de Ventas) y el de cada renglón. */
export interface RespuestaDeOrdenDeInventarios {
  documentoId: string;
  numero: number;
  costoCentavos: number;
  porLinea: CostoDeRenglonDeOrden[];
}

/** Las clases de documento que se anulan por la orden de su origen (A-14). */
export type ClaseAnulablePorOrigen =
  | 'salida_por_venta'
  | 'devolucion_de_venta'
  | 'salida_a_produccion'
  | 'entrada_de_produccion'
  | 'costo_adicional'
  | 'rebaja_de_costo';

declare module './mediador.contratos.js' {
  /**
   * Órdenes de Inventarios (ver `docs/modulos/diseno-ventas-y-caja.md` §7.1 y §13.1). Corren en la transacción de quien
   * las pide, con su operador (la bodega debe estar entre las que ve) y **sin** permiso propio: lo exige la ruta de
   * origen. Son idempotentes por `origen`: repetir una orden devuelve el documento vigente que ya dejó.
   */
  interface OrdenesEntreModulos {
    /** Saca de la bodega lo vendido, al costo del método. */
    'inventarios.registrar_salida_por_venta': {
      datos: {
        origen: OrigenDeOrdenDeInventarios;
        bodegaId: string;
        fecha: string;
        observaciones?: string | null;
        renglones: RenglonDeOrdenDeInventarios[];
      };
      respuesta: RespuestaDeOrdenDeInventarios;
    };
    /** Devuelve a su bodega lo vendido, al costo vigente de su salida (A-15). `origen` es la devolución, no la venta. */
    'inventarios.registrar_devolucion_de_venta': {
      datos: {
        origen: OrigenDeOrdenDeInventarios;
        fecha: string;
        observaciones?: string | null;
        renglones: { movimientoDeSalidaId: string; cantidad: string; unidadId?: string | null }[];
      };
      respuesta: RespuestaDeOrdenDeInventarios;
    };
    /** Anula el documento que ordenó ese origen; es la única forma de anularlo (A-14). */
    'inventarios.anular_documento_de_origen': {
      datos: { origen: OrigenDeOrdenDeInventarios; clase: ClaseAnulablePorOrigen; motivo: string };
      respuesta: { documentoId: string };
    };
  }

  interface PreguntasEntreModulos {
    /**
     * Antes de cerrar un mes del inventario, Inventarios pregunta a los demás módulos activos qué saben que afecte
     * ese cierre (por ejemplo, materiales que salieron hacia una obra y no se han capitalizado). `periodo` es
     * `aaaa-mm-01`; el operador lleva la empresa del cierre. Quien no tiene nada que decir responde `null`.
     */
    'inventarios.revisar_cierre_del_mes': {
      datos: { empresaId: string; periodo: string };
      respuesta: { nombreDelModulo: string; hallazgos: HallazgoDeOtroModuloEnElCierre[] } | null;
    };
  }
  interface AvisosEntreModulos {
    /**
     * Una salida de Inventarios hacia un activo en construcción (`obra_de_activo_fijo`) está por anularse: Activos fijos
     * anula su costo o lanza su error (por ejemplo, si el activo ya se puso en uso); el error deshace la anulación.
     */
    'inventarios.salida_por_anular': { documentoId: string; activoId: string };
  }
}

export {};
