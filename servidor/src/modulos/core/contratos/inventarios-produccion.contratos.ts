import type {
  OrigenDeOrdenDeInventarios,
  RenglonDeOrdenDeInventarios,
  RespuestaDeOrdenDeInventarios,
  PorSalida,
} from './inventarios.contratos.js';
import type { PoliticaDelCostoEnEvento } from './inventarios-costos.contratos.js';

/** Un renglón de lo que entra de una producción: lleva el costo fijo que calculó el origen, en centavos enteros. */
export interface RenglonDeEntradaDeProduccion extends RenglonDeOrdenDeInventarios {
  costoCentavos: number;
  /**
   * El lote por su código: si el artículo no lo tiene, Inventarios lo crea (el cultivo y el ciclo, p. ej.). No va con
   * `loteId`. Si el código ya existe con otra fecha de las que se digan, se rechaza (`lote_invalido`).
   */
  lote?: { codigo: string; fechaDeVencimiento?: string | null; fechaDeFabricacion?: string | null } | null;
}

/** Cuánto de un ajuste de costo absorbió la entrada y cuánto fue a resultados (lo ya vendido o consumido), con signo. */
export interface RepartoDeAjusteDeCosto {
  movimientoDeEntradaId: string;
  absorbidoCentavos: number;
  aResultadosCentavos: number;
  /** El tipo de la entrada y a qué salidas fue lo que no se absorbió (CT-INV-b); CU-CT-b usa `porSalida`. */
  tipoDeInventario: string;
  /** El tipo con que entró: a su costo de ventas va lo que no tiene salida. */
  tipoDeLaEntrada: string;
  porSalida: PorSalida[];
  sinSalidaCentavos: number;
}

declare module './mediador.contratos.js' {
  /**
   * Órdenes de Inventarios para Cultivos y Producción (`docs/modulos/diseno-ventas-y-caja.md` §7.1, paso REC-2). Igual
   * que las de venta: corren en la transacción de quien las pide, sin permiso propio, idempotentes por `origen`, y se
   * anulan con `inventarios.anular_documento_de_origen`.
   */
  interface OrdenesEntreModulos {
    /** Saca de la bodega los insumos de una producción (aplicación, orden), al costo del método. */
    'inventarios.registrar_salida_a_produccion': {
      datos: {
        origen: OrigenDeOrdenDeInventarios;
        bodegaId: string;
        fecha: string;
        observaciones?: string | null;
        renglones: RenglonDeOrdenDeInventarios[];
      };
      respuesta: RespuestaDeOrdenDeInventarios;
    };
    /** Mete a la bodega lo producido (cosecha, producto terminado) al costo fijo que calculó el origen. */
    'inventarios.registrar_entrada_de_produccion': {
      datos: {
        origen: OrigenDeOrdenDeInventarios;
        bodegaId: string;
        fecha: string;
        observaciones?: string | null;
        renglones: RenglonDeEntradaDeProduccion[];
      };
      respuesta: RespuestaDeOrdenDeInventarios;
    };
    /**
     * De qué lote sacar cada renglón (primero el que vence antes) y cuánto falta, sin mover nada. Nunca propone vencidos,
     * lo que ya se tomó ni lo apartado por pérdidas que esperan aprobación. Toma los candados de los artículos: se piden todos los de la operación en una sola llamada.
     */
    'inventarios.proponer_lotes': {
      datos: {
        bodegaId: string;
        fecha: string;
        /**
         * Los renglones seguidos con el mismo `grupo` se toman completos o no se toman: si a uno le falta, ninguno
         * descuenta lo disponible para los que siguen (lo propuesto para ese grupo no se usa).
         */
        renglones: Array<{ articuloId: string; cantidad: string; unidadId?: string | null; grupo?: string | null }>;
        /** Lo que la misma operación ya tomó en otra llamada, en la unidad base. */
        yaTomado?: Array<{ articuloId: string; loteId: string | null; cantidad: string }>;
      };
      /** Un renglón por cada uno pedido, con las cantidades en la unidad base. */
      respuesta: {
        renglones: Array<{
          articuloId: string;
          lotes: Array<{ loteId: string | null; cantidad: string }>;
          faltante: string;
        }>;
      };
    };
    /**
     * Con `false`, el artículo (lo que se hace al vender) no admite entradas nuevas, no se cuenta ni se muestra en cero;
     * lo que quede se puede sacar. Deja auditoría en `inventarios.articulos` si cambia.
     */
    'inventarios.marcar_si_lleva_existencia': {
      datos: { articuloId: string; llevaExistencia: boolean };
      respuesta: { cambio: boolean };
    };
    /**
     * Cada renglón en la unidad base de su artículo, con el costo promedio de la empresa y si queda existencia: con esto
     * Producción revisa sus recetas y calcula su costo esperado. Solo lee.
     * @throws RecursoNoEncontrado, ElementoInactivo (salvo `aceptarInactivos`), UnidadSinConversion.
     */
    'inventarios.medir_renglones': {
      datos: {
        renglones: Array<{ articuloId: string; cantidad: string; unidadId?: string | null }>;
        aceptarInactivos?: boolean;
      };
      /** Un renglón por cada uno pedido, en el mismo orden. */
      respuesta: {
        renglones: Array<{
          articuloId: string;
          unidadBaseId: string;
          manejaLotes: boolean;
          manejaVencimiento: boolean;
          /** En la unidad base, con 4 decimales. */
          cantidadBase: string;
          /** Por unidad base, con 6 decimales; cero si nunca ha habido existencia. */
          costoUnitario: string;
          hayExistencia: boolean;
          /** Lo que pesa `cantidadBase`, en libras con 4 decimales; nulo si la unidad base no es de masa. */
          masaEnLibras: string | null;
        }>;
      };
    };
    /**
     * Si la empresa tiene débito de IVA en esa fecha (sin datos fiscales se asume el régimen general): con eso
     * Producción le quita el IVA a los precios con que reparte el costo. Solo lee.
     */
    'inventarios.regimen_de_iva_en': { datos: { fecha: string }; respuesta: { conDebito: boolean } };
    /**
     * Toma los candados de una operación de Producción en el orden de siempre: primero los ajustes (por id) y después
     * todos los artículos en una sola llamada, hasta el fin de la transacción.
     */
    'inventarios.tomar_candados_de_produccion': {
      datos: { articuloIds: string[]; ajusteIds?: string[] };
      respuesta: { tomados: true };
    };
    /**
     * Ajusta el costo de entradas de producción ya hechas (el cierre de un ciclo reparte la diferencia): un costo adicional
     * si `montoCentavos` es positivo, una rebaja de costo si es negativo, repartido por el valor de las entradas. Falla
     * cerrada (S-7): si alguna entrada no existe, no se ve, no es de ese módulo o no es de uno de los
     * `origenDeLasEntradas`, responde `entradas_de_origen_invalidas` y no ajusta nada. Idempotente por
     * `(modulo, documentoDeOrigenId)` y signo; se anula con `inventarios.anular_documento_de_origen`.
     */
    'inventarios.ajustar_costo_de_origen': {
      datos: {
        modulo: string;
        /** El documento que pide el ajuste (el cierre). */
        documentoDeOrigenId: string;
        /** Los documentos de origen de las entradas (las cosechas del ciclo): cada entrada debe ser de uno de ellos. */
        origenDeLasEntradas: string[];
        fecha: string;
        /** Ids de los documentos `entrada_de_produccion` que reciben el ajuste. */
        entradas: string[];
        /** Centavos enteros con signo, distinto de cero. */
        montoCentavos: number;
        base: 'valor';
        /**
         * Si el origen ya sabe cuánto toca a cada entrada (el cierre de un ciclo la reparte por el valor de referencia de
         * cada producto, no por su costo): los movimientos de entrada y su parte, con el signo del monto y sumando
         * exactamente `montoCentavos`. Los movimientos que no figuran no reciben nada. Sin esto, se reparte por el valor
         * (costo) con que entró cada entrada.
         */
        partes?: Array<{ movimientoDeEntradaId: string; montoCentavos: number }>;
        observaciones?: string | null;
      };
      respuesta: { documentoId: string; repartos: RepartoDeAjusteDeCosto[] } & PoliticaDelCostoEnEvento;
    };
    /**
     * Qué parte de un monto por entrada toca a lo que sigue en bodega y qué parte a cada salida ya hecha, a una fecha. No
     * registra nada: es el mismo cálculo de `ajustar_costo_de_origen`, para que quien produjo sepa a qué corresponde un
     * valor que no va al inventario.
     */
    'inventarios.desglosar_por_salida': {
      datos: {
        modulo: string;
        origenDeLasEntradas: string[];
        fecha: string;
        /** Los documentos `entrada_de_produccion`. */
        entradas: string[];
        /** Centavos enteros distintos de cero, todos del mismo signo, sin repetir la entrada. */
        partes: Array<{ movimientoDeEntradaId: string; montoCentavos: number }>;
      };
      respuesta: { repartos: RepartoDeAjusteDeCosto[] };
    };
    /**
     * A qué fue cada costo adicional o rebaja ya registrado, con lo que hoy dice su reparto. Solo lee: Contabilidad la usa
     * para el cierre anterior a que la orden del ajuste lo respondiera.
     */
    'inventarios.repartos_de_documentos': {
      datos: { documentoIds: string[] };
      respuesta: { repartos: Array<RepartoDeAjusteDeCosto & { documentoId: string }> };
    };
  }
}
