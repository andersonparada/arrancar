/**
 * Órdenes, preguntas y avisos de `inventarios` entre módulos: lo que otros módulos le piden (salidas por venta, para
 * otro módulo, anulaciones por origen) y lo que él les pregunta. Se re-exporta desde `inventarios.contratos.ts`.
 */
import type { HallazgoDeOtroModuloEnElCierre } from './inventarios.contratos.js';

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
  /** La línea del documento que ordena (la de la venta): el movimiento la recuerda. */
  lineaDeOrigenId?: string | null;
}

/** Lo que costó cada renglón, en el mismo orden en que se pidió; en centavos enteros, siempre en positivo. */
export interface CostoDeRenglonDeOrden {
  articuloId: string;
  movimientoId: string;
  costoCentavos: number;
  /** El tipo de inventario del renglón, para quien contabiliza lo que ordenó. */
  tipoDeInventario?: string;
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
  | 'salida_por_consumo'
  | 'salida_por_venta'
  | 'devolucion_de_venta'
  | 'salida_a_produccion'
  | 'entrada_de_produccion'
  | 'correccion_de_produccion'
  | 'costo_adicional'
  | 'rebaja_de_costo';

/** El dueño de los archivos con el acta o la denuncia de un faltante: se abren por la ruta de los ajustes. */
export const RECURSO_DE_SOPORTES_DE_AJUSTE = 'inventarios.ajustes';

/** Por qué no volvió la mercadería de una venta anulada: una merma o una salida especial, con sus causas. */
export type CausaDeMermaEnOrden =
  'perecedero_o_vencimiento' | 'caso_fortuito' | 'robo_o_hurto' | 'sin_causa_exceptuada';

export type HechoQueReclasifica =
  | {
      tipo: 'merma';
      causa: CausaDeMermaEnOrden;
      /** La de los artículos que no llevan la de arriba (los ingredientes de lo preparado, PRO-4). */
      causasPorArticulo?: { articuloId: string; causa: CausaDeMermaEnOrden }[];
      soporteNumero: string | null;
      /** Subido antes con dueño `RECURSO_DE_SOPORTES_DE_AJUSTE`; solo vale con su número. */
      soporteArchivoId: string | null;
    }
  | {
      tipo: 'salida_especial';
      causa: 'retiro_del_dueno' | 'donacion' | 'muestra';
      soporte: string;
      entregadoA: string | null;
    };

/** El documento que reemplazó una salida por venta; nunca lleva costos. */
export interface DocumentoDeReemplazo {
  /** El origen de la salida que reemplaza. */
  origenId: string;
  documentoId: string;
  clase: 'ajuste' | 'salida_especial';
  numero: number;
  /** Solo en la merma. */
  ajusteId: string | null;
  numeroDeAjuste: number | null;
}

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
    /**
     * Saca de la bodega lo que consume otro módulo (medicinas y alimento de Ganadería, insumos de una siembra): una salida
     * por consumo con destino `otro_modulo`, al costo del método. `origen.modulo` es el módulo de destino y
     * `origen.documentoId` su referencia. El concepto de gasto es lo que Contabilidad lleva a gasto (GA-1); si no viene,
     * se toma el que propone el primer artículo (INV-A10). Si aun así falta, la salida no va a gasto y el módulo la
     * capitaliza, salvo que pida `exigirConceptoDeGasto` (Ganadería en GA-1): entonces se rechaza. Anular: `inventarios.anular_documento_de_origen` con la clase
     * `salida_por_consumo`.
     */
    'inventarios.registrar_salida_para_otro_modulo': {
      datos: {
        origen: OrigenDeOrdenDeInventarios;
        bodegaId: string;
        fecha: string;
        observaciones?: string | null;
        conceptoDeGastoId?: string | null;
        exigirConceptoDeGasto?: boolean;
        localidadId?: string | null;
        departamentoId?: string | null;
        renglones: RenglonDeOrdenDeInventarios[];
      };
      respuesta: RespuestaDeOrdenDeInventarios;
    };
    /**
     * Exige que el mes de la fecha siga abierto y mantiene hasta el fin de la transacción el candado compartido del
     * cierre: lo pide quien registra algo que saldrá del kardex después (una venta por descargar), para que el mes no se
     * cierre a la vez. Lanza `MesCerrado`.
     */
    'inventarios.exigir_mes_abierto': { datos: { fecha: string }; respuesta: { periodo: string } };
    /**
     * Al anular una venta cuya mercadería no volvió (VCJ-4j): quita la `salida_por_venta` de cada origen (con su mes
     * cerrado, con una devolución de hoy) y registra, con fecha de hoy, un ajuste de faltante ya aprobado o una salida
     * especial por la misma cantidad. **Es la única orden que pide permiso**: el de aprobar ajustes a quien autoriza
     * (merma), o el de registrar salidas especiales a quien la pide o a quien autoriza. Idempotente por origen.
     */
    'inventarios.reclasificar_salida_por_venta': {
      datos: {
        modulo: string;
        /** El origen de cada salida vigente de la venta (la venta y cada línea descargada después), sin repetir. */
        origenes: string[];
        fecha: string;
        motivo: string;
        /** «Venta CV-000123». */
        referencia: string;
        /** De la autorización consumida: nunca de la solicitud del cliente. */
        autorizadoPor: string;
        hecho: HechoQueReclasifica;
      };
      respuesta: { documentos: DocumentoDeReemplazo[]; requiereFactura: boolean; avisos: string[] };
    };
    /**
     * Lo devuelto de algo hecho al vender que se perdió (`PRODUCCION.md` §8.3): vuelve con su devolución y sale el mismo
     * día por un ajuste de faltante ya aprobado, uno por bodega, con el permiso de quien autoriza (como la merma de una
     * venta anulada). Cada renglón nombra el documento de devolución del que sale y con qué origen quedaría el ajuste.
     * @throws FaltaPermisoParaReclasificar.
     */
    'inventarios.registrar_perdida_de_devolucion': {
      datos: {
        modulo: string;
        fecha: string;
        motivo: string;
        referencia: string;
        autorizadoPor: string;
        hecho: Extract<HechoQueReclasifica, { tipo: 'merma' }>;
        renglones: { origenId: string; documentoId: string }[];
      };
      respuesta: { documentos: DocumentoDeReemplazo[]; requiereFactura: boolean; avisos: string[] };
    };
    /** Anula los ajustes de esa pérdida (al anular la devolución); los orígenes sin ajuste se ignoran. */
    'inventarios.anular_perdida_de_devolucion': {
      datos: { modulo: string; origenes: string[]; motivo: string };
      respuesta: { anulados: number };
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
