/**
 * Eventos de `inventarios` (ver `docs/modulos/diseno-inventarios.md` §9), de después de confirmar, para la futura
 * Contabilidad y quien quiera escucharlos. El dinero va en centavos enteros (quetzales) y las cantidades como texto con
 * 4 decimales en la unidad base del artículo. Los de este paso: recepciones, devoluciones, rebajas, entradas manuales,
 * salidas por consumo, salidas especiales, ajustes aprobados, traslados, anulaciones, recálculos y cierres de mes.
 */
import type { DatosDeDocumentoAnuladoDeInventario } from './inventarios-contabilidad.contratos.js';
import type {
  ArrastreEnEvento,
  DiferenciaDeRepartoEnEvento,
  DiferenciaDeSalidaEnEvento,
  PoliticaDelCostoEnEvento,
  RepartoAjustadoEnEvento,
} from './inventarios-costos.contratos.js';

type TipoDeInventario = string;

export interface RenglonDeEvento {
  movimientoId: string;
  articuloId: string;
  tipoDeInventario: TipoDeInventario;
  cantidad: string;
  costoCentavos: number;
  /** La línea del Libro de compras de donde viene (recepciones, devoluciones y rebajas). */
  lineaDeCompraId?: string | null;
  /** Si el costo de esa línea está en el puente de compras de inventario; nulo si no viene del libro (CT-INV). */
  lineaEnPuente?: boolean | null;
  /** El concepto de gasto de la línea del libro, para lo que no está en el puente. */
  conceptoDeGastoId?: string | null;
  /** La parte de `costoCentavos` que es IVA no acreditable; 0 si la línea está en el puente o no viene del libro. */
  ivaNoAcreditableCentavos?: number;
  /** Devolución a proveedor: el valor sin existencia que sale además del costo (va a costo de ventas). */
  residuoCentavos?: number;
}

export interface DatosComunes {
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
      repartos: RepartoAjustadoEnEvento[];
    } & PoliticaDelCostoEnEvento;
    /** Salió mercadería por consumo, con su destino. */
    'inventarios.salida_registrada': DatosComunes & {
      destino: string;
      conceptoDeGastoId: string | null;
      localidadId: string | null;
      departamentoId: string | null;
      activoFijoId: string | null;
      /** Solo con destino `otro_modulo`: el módulo que la ordenó y su referencia (siembra, lote de ganado…). */
      moduloDeDestino: string | null;
      referenciaDeDestino: string | null;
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
        /** Solo en un faltante: si tiene acta o denuncia con su número y su archivo (no es `requiereFactura`). */
        conSoporte?: boolean | null;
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
    'inventarios.documento_anulado': DatosDeDocumentoAnuladoDeInventario;
    /** El costo de salidas anteriores cambió por un movimiento con fecha anterior o una anulación. */
    'inventarios.costo_recalculado': {
      empresaId: string;
      causa: string;
      /** El documento que lo causó; nulo en un cambio de método (`causa: 'cambio_de_metodo'`). */
      documentoId: string | null;
      /** La del documento que lo causa; en un cambio de método, desde cuándo rige. */
      fecha?: string;
      recalculoId?: string;
      diferencias: DiferenciaDeSalidaEnEvento[];
      repartos: DiferenciaDeRepartoEnEvento[];
      arrastres?: ArrastreEnEvento[];
    } & PoliticaDelCostoEnEvento;
    /** Se completó el soporte de un faltante ya aprobado (CT-INV-b). */
    'inventarios.soporte_de_faltante_completado': {
      empresaId: string;
      ajusteId: string;
      documentoId: string;
      movimientoId: string;
      tipoDeInventario: TipoDeInventario;
      /** El día en que se completó. */
      fecha: string;
      fechaDelFaltante: string;
      /** Lo que cambia de cuenta: lo que sigue faltando o, al anular un error de registro, el costo de este. */
      costoCentavos: number;
      /** El ajuste de error de registro que se anuló, si el cambio viene de anularlo. */
      ajusteDeCorreccionId?: string | null;
    };
    /** Un faltante ya aprobado quedó sin soporte, o volvió a no tenerlo (INV-SF): la partida contraria. */
    'inventarios.soporte_de_faltante_retirado': {
      empresaId: string;
      ajusteId: string;
      documentoId: string;
      movimientoId: string;
      tipoDeInventario: TipoDeInventario;
      /** El día en que se retiró. */
      fecha: string;
      fechaDelFaltante: string;
      /** Lo que cambia de cuenta: lo que sigue faltando o, al anular un error de registro, el costo de este. */
      costoCentavos: number;
      ajusteDeCorreccionId?: string | null;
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
  tipoDeInventario?: TipoDeInventario;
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
  /** La causa de la salida especial o del faltante corregido. */
  causa?: string | null;
  conSoporte?: boolean | null;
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
  /** La pantalla de la app donde se resuelve; el cliente solo la ofrece a quien puede abrirla. */
  enlace?: { texto: string; ruta: string };
}

export * from './inventarios-costos.contratos.js';
export * from './inventarios-ordenes.contratos.js';
export * from './inventarios-por-facturar.contratos.js';

export {};
