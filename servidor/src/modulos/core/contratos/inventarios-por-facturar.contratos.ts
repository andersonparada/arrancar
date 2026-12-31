/**
 * Eventos de «Me llegó» (`docs/modulos/planes-2026-12-28/ME-LLEGO.md` §9): mercadería de un proveedor que entra antes
 * de la factura. Contabilidad pone sus reglas en el paso B4. El dinero va en centavos de quetzal.
 */
import type { EventosDominio } from '../eventos/bus-eventos.js';
import type { DatosComunes } from './inventarios.contratos.js';
import './mediador.contratos.js';

/** Lo que se liga o se desliga de una entrada a una línea de la factura. */
export interface RenglonLigadoEnEvento {
  entradaId: string;
  movimientoId: string;
  articuloId: string;
  lineaDeCompraId: string;
  /** La cantidad en la unidad base, como texto decimal. */
  cantidad: string;
  /** Lo que sale de «por facturar». */
  costoRecibidoCentavos: number;
  /** Lo que cobra la factura; la diferencia va en el ajuste, que publica `costo_ajustado`. */
  costoFacturadoCentavos: number;
}

export interface DatosDeEntradaFacturada {
  empresaId: string;
  /** La liga. */
  documentoId: string;
  fecha: string;
  documentoDeCompraId: string;
  proveedorId: string;
  renglones: RenglonLigadoEnEvento[];
}

export interface DatosDeBajaPorFacturar {
  empresaId: string;
  /** La baja. */
  documentoId: string;
  entradaId: string;
  movimientoId: string;
  articuloId: string;
  proveedorId: string;
  fecha: string;
  claseDeBaja: 'bonificacion' | 'regalo' | 'deuda_perdonada';
  /** La deuda que se quita. */
  montoCentavos: number;
  /** Solo en la bonificación: lo que bajó en bodega y en lo que ya había salido. */
  enBodegaCentavos: number;
  yaSalidoCentavos: number;
  /**
   * Solo en la bonificación registrada: a dónde fue su rebaja, como en `costo_ajustado` (que ella no publica). Su
   * contrapartida es lo por facturar y no el puente.
   */
  ajuste: EventosDominio['inventarios.costo_ajustado'] | null;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** Entró mercadería sin factura: el costo estimado de cada renglón queda por facturar a ese proveedor. */
    'inventarios.entrada_por_facturar_registrada': DatosComunes & { proveedorId: string };
    /**
     * Se devolvió al proveedor mercadería que todavía no facturó. `costoCentavos` es lo que baja de lo por facturar;
     * `residuoCentavos`, la diferencia con lo que salió del inventario, que va a costo de ventas.
     */
    'inventarios.devolucion_por_facturar': DatosComunes & { proveedorId: string; entradaId: string };
    /** Se ligó una factura, recibo o factura especial a entradas por facturar. */
    'inventarios.entrada_facturada': DatosDeEntradaFacturada;
    /** Se deshizo una liga: lo ligado vuelve a estar por facturar. */
    'inventarios.entrada_desligada': DatosDeEntradaFacturada;
    'inventarios.baja_por_facturar': DatosDeBajaPorFacturar;
    'inventarios.baja_por_facturar_deshecha': DatosDeBajaPorFacturar;
  }
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    /**
     * De los documentos de un módulo que ordenaron salidas de bodega, los que a `fecha` seguían en proceso (una siembra
     * sin cerrar, un lote sin terminar): su costo todavía no era gasto.
     */
    'inventarios.consumos_en_proceso': {
      datos: { documentosDeOrigen: string[]; fecha: string };
      respuesta: { documentosDeOrigen: string[] };
    };
  }
  interface AvisosEntreModulos {
    /** Antes de desligar una factura: quien ya autorizó o pagó el documento lanza su error y no queda nada. */
    'inventarios.liga_por_deshacer': { documentoDeCompraId: string };
  }
}

export {};

/** Un renglón de mercadería que otro módulo (Órdenes de compra) recibe antes de la factura. */
export interface RenglonRecibidoPorOrden {
  /** La línea que lo pidió: el movimiento la recuerda. */
  lineaDeOrigenId: string;
  articuloId: string;
  unidadId: string | null;
  cantidad: string;
  loteId: string | null;
  loteNuevo: { codigo: string; fechaDeVencimiento: string | null; fechaDeFabricacion: string | null } | null;
  /** El precio pactado o calculado de lo que llegó; nulo si no lo hay (la bodega propone o queda «falta el precio»). */
  precio: {
    monto: string;
    precioConIva: boolean;
    exento: boolean;
    combustible: { combustibleId: string; galones: string } | null;
  } | null;
}

export interface EntradaPorFacturarOrdenada {
  origen: { modulo: string; documentoId: string };
  bodegaId: string;
  fecha: string;
  proveedorId: string;
  numeroDeVale: string | null;
  recibidoPor: string | null;
  observaciones: string | null;
  claveDeIdempotencia: string;
  renglones: RenglonRecibidoPorOrden[];
}

declare module './mediador.contratos.js' {
  /**
   * Órdenes que Inventarios atiende para quien recibe mercadería sin factura. Como las demás, corren en la transacción
   * de quien las pide, con su operador (la bodega debe estar entre las que ve) y sin permiso propio.
   */
  interface OrdenesEntreModulos {
    /** «Me llegó» ordenado por otro documento; nunca responde costos. */
    'inventarios.registrar_entrada_por_facturar': {
      datos: EntradaPorFacturarOrdenada;
      respuesta: { documentoId: string; avisos: string[] };
    };
    /** La única forma de anular la entrada que ordenó ese origen. */
    'inventarios.anular_entrada_por_facturar': {
      datos: { origen: { modulo: string; documentoId: string }; motivo: string };
      respuesta: { documentoId: string };
    };
  }
}

/** La factura que otro módulo (Órdenes de compra) liga a lo que él recibió. */
export interface LigaOrdenada {
  origen: { modulo: string };
  claveDeIdempotencia: string;
  documentoDeCompraId: string;
  motivoDeLaDiferencia: string | null;
  /** Si quien lo pide ve costos: sin eso, el error no lleva cifras. */
  verCostos: boolean;
  /** Una por cada parte que se liga; una línea repartida entre varios destinos se repite. */
  lineas: {
    lineaId: string;
    /** Lo que cobra esta parte, no toda la línea. */
    cantidadFacturada: string;
    /** El costo en quetzales que le toca a esta parte: es lo único que se reparte entre sus entradas. */
    costoDeLaParte: string;
    unidadId: string | null;
    entradas: { movimientoId: string; cantidad: string | null }[];
  }[];
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /** Liga sin responder costos; `ligaId` es nulo si de esas entradas ya no quedaba nada por facturar. */
    'inventarios.ligar_factura_a_entrada': {
      datos: LigaOrdenada;
      respuesta: { ligaId: string | null; avisos: string[] };
    };
    'inventarios.desligar_factura_de_entrada': {
      datos: { origen: { modulo: string }; ligaId: string; motivo: string };
      respuesta: { ligaId: string };
    };
  }
}
