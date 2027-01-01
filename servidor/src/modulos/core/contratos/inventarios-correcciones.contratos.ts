/**
 * Lo que Producción le pide a Inventarios para corregir el peso de lo que entró de un lote (D2): revisar que se pueda y
 * registrar un solo documento del kardex, sin tocar la entrada anotada.
 */
import type { PoliticaDelCostoEnEvento } from './inventarios.contratos.js';
import type { RepartoDeAjusteDeCosto } from './inventarios-produccion.contratos.js';

/** Un conteo anulado después del lote en el que ya se habían escrito cantidades: quien aprueba debe verlo. */
export interface ConteoAnuladoConCantidades {
  numero: number;
  fecha: string;
  articuloId: string;
  motivo: string;
  contado: string;
  esperado: string;
}

export interface ArticuloPorRevisar {
  articuloId: string;
  /** Positivo si de verdad entró más que lo anotado; negativo si menos; cero al anular el lote entero. */
  sentido: 1 | -1 | 0;
}

export interface RenglonDeCorreccionPedido {
  movimientoDeEntradaId: string;
  /** Diezmilésimas de la unidad base: lo que de verdad entró menos lo anotado; cero si solo cambia de costo. */
  diferencia: number;
  /** Centavos con el signo de la diferencia: el costo fijo de esa cantidad. */
  costoDeLaCantidadCentavos: number;
  /** Centavos con signo: lo que se suma al valor de la entrada. La suma con los costos de cantidad es cero. */
  parteCentavos: number;
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /**
     * Falla si algún artículo ya se contó después del lote o está en un conteo en curso. Con `bloquear`, antes toma el
     * candado de todas las bodegas: así ningún conteo se abre ni se cierra mientras se aplica.
     */
    'inventarios.revisar_articulos_ya_contados': {
      datos: {
        fechaDelLote: string;
        /** El momento en que se anotó el lote (ISO). */
        anotadoEn: string;
        bodegaDelLote: string;
        articulos: ArticuloPorRevisar[];
        /** Los ajustes por lo dañado del propio lote: no cuentan como otra pérdida. */
        ajustesDelLote: string[];
        bloquear: boolean;
        /**
         * Las entradas del lote cuyo costo cambiaría, el total o el de la unidad (con un solo producto solo cambia este):
         * se mira si algo que salió de ellas ya se facturó.
         */
        entradasConCambioDeCosto?: string[];
      };
      respuesta: {
        conteosAnulados: ConteoAnuladoConCantidades[];
        articulosConAjustes: string[];
        articulosYaFacturados: string[];
      };
    };
    'inventarios.corregir_entrada_de_produccion': {
      datos: {
        origen: { modulo: string; documentoId: string };
        /** El lote que ordenó la entrada y el documento de esa entrada. */
        loteDeOrigenId: string;
        documentoDeEntradaId: string;
        bodegaId: string;
        fecha: string;
        observaciones: string | null;
        renglones: RenglonDeCorreccionPedido[];
      };
      respuesta: {
        documentoId: string;
        /** El movimiento de cantidad de cada entrada cuyo peso cambió. */
        movimientos: { movimientoDeEntradaId: string; movimientoId: string }[];
        repartos: RepartoDeAjusteDeCosto[];
      } & PoliticaDelCostoEnEvento;
    };
  }
}
