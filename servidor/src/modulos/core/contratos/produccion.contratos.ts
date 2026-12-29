import type {} from '../eventos/bus-eventos.js';
import type {} from './mediador.contratos.js';

/** Qué clase de costo pasa a producción: la llave de la cuenta que lo recibe, con su nombre en pantalla. */
export const CLASES_DE_COSTO = {
  manoDeObra: { llave: 'mano_de_obra', nombre: 'Mano de obra' },
  gastosIndirectos: { llave: 'gastos_indirectos', nombre: 'Gastos indirectos' },
} as const;

/** Un movimiento de Inventarios que dejó un lote: lo que se consumió o lo que entró, con su costo en centavos enteros. */
export interface MovimientoDeOrden {
  movimientoId: string;
  tipo: 'consumo' | 'entrada';
  costoCentavos: number;
  /** A la cuenta de inventario de este tipo: el del artículo consumido o el del producto que entró. */
  tipoDeInventario: string;
}

export interface DatosDeOrdenTerminada {
  empresaId: string;
  ordenId: string;
  fecha: string;
  numero: number;
  movimientos: MovimientoDeOrden[];
  manoDeObraCentavos: number;
  gastosIndirectosCentavos: number;
}

export interface DatosDeOrdenAnulada {
  empresaId: string;
  ordenId: string;
  fecha: string;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'produccion.orden_terminada': DatosDeOrdenTerminada;
    'produccion.orden_anulada': DatosDeOrdenAnulada;
  }
}

/** Una línea vendida que se hace al vender; la cantidad va en la unidad base del producto. */
export interface LineaPorPreparar {
  lineaId: string;
  articuloId: string;
  /** El nombre con que se vende, para los mensajes. */
  nombre: string;
  cantidad: string;
  /** Lo que se eligió o quitó al venderla; sin la lista (no hubo a quién preguntar) sale lo principal de la receta. */
  elecciones?: EleccionDeRenglon[] | undefined;
}

/**
 * Lo elegido de un ingrediente para toda la línea, en porciones de la receta (un banana split con 3 bolas y 2 vendidos
 * son 6): cuántas de cada artículo, y en cuántas unidades no lo lleva.
 */
export interface EleccionDeRenglon {
  renglonId: string;
  articulos: { articuloId: string; veces: string }[];
  sin: string;
}

/** Un artículo que la receta permite en un ingrediente. */
export interface ArticuloPermitido {
  articuloId: string;
  nombre: string;
}

/** Lo que se pregunta al vender algo que se hace al momento; nunca cantidades ni costos. */
export interface RenglonConOpciones {
  renglonId: string;
  nombre: string;
  /** Porciones por cada unidad vendida. */
  veces: number;
  /** Se elige cuál de los artículos; si no, sale el principal. */
  seElige: boolean;
  sePuedeQuitar: boolean;
  /** Por nombre. */
  articulos: ArticuloPermitido[];
}

export interface OpcionesDeReceta {
  articuloId: string;
  renglones: RenglonConOpciones[];
}

/** Un ingrediente de lo ya preparado, en la unidad base. */
export interface IngredientePreparado {
  renglonId: string;
  articuloId: string;
  nombre: string;
  cantidad: string;
  /** Lo que la receta permite en ese ingrediente además de este; vacío si no hay con qué cambiarlo. */
  alternativas: ArticuloPermitido[];
}

/** De qué artículo y lote sale cuánto, en la unidad base. */
export interface IngredienteQueSale {
  articuloId: string;
  loteId: string | null;
  cantidad: string;
}

export interface LineaPreparada {
  lineaId: string;
  /** Con lotes: primero el que vence antes. Vacío si falta algo: la línea no sale a medias. */
  ingredientes: IngredienteQueSale[];
  /** Los nombres de los ingredientes que no alcanzan. */
  faltantes: string[];
}

declare module './mediador.contratos.js' {
  /**
   * Lo que Ventas le pide a Producción al vender algo que se hace al momento (`PRODUCCION.md` §8). Corren en la
   * transacción de la venta, sin permiso propio.
   */
  interface OrdenesEntreModulos {
    /**
     * Guarda qué lleva cada línea (la receta que rige en la fecha) y propone de qué lotes sacarlo. Repetirla para la misma
     * línea responde lo guardado, con lotes nuevos. Toma los candados de todos los artículos de la venta.
     * @throws RecetaNoEsAlVender, RecetaSinVersionEnLaFecha.
     */
    'produccion.preparar_venta': {
      datos: {
        ventaId: string;
        bodegaId: string;
        fecha: string;
        lineas: LineaPorPreparar[];
        /** Lo que la misma venta saca sin receta: se le resta a lo disponible. */
        yaTomado: IngredienteQueSale[];
      };
      respuesta: { lineas: LineaPreparada[] };
    };
    /** La venta se anuló: sus preparaciones dejan de estar vigentes. */
    'produccion.cerrar_preparaciones': { datos: { ventaId: string }; respuesta: { cerradas: number } };
    /**
     * Al anotar un pedido: guarda lo elegido de las líneas cuya receta deja elegir o quitar, para entregarlo así.
     * @throws EleccionIncompleta, EleccionNoPermitida.
     */
    'produccion.guardar_elecciones': {
      datos: { ventaId: string; fecha: string; lineas: LineaPorPreparar[] };
      respuesta: { guardadas: number };
    };
    /**
     * «Usar otro ingrediente» en lo que está por descargar, entre los que la receta permite.
     * @throws EleccionNoPermitida.
     */
    'produccion.cambiar_ingrediente': {
      datos: { lineaDeVentaId: string; renglonId: string; de: string; a: string };
      respuesta: { cambiada: true };
    };
  }

  interface PreguntasEntreModulos {
    /** Los artículos con una receta activa y publicada que se hace al venderlos. */
    'produccion.articulos_al_vender': {
      datos: Record<string, never>;
      respuesta: { articuloIds: string[] };
    };
    /** De esos artículos, los que se hacen al vender y preguntan algo, según la receta que rige en la fecha. */
    'produccion.opciones_para_vender': {
      datos: { articuloIds: string[]; fecha: string };
      respuesta: { recetas: OpcionesDeReceta[] };
    };
    /** Lo que lleva cada línea ya preparada, en la unidad base. */
    'produccion.ingredientes_de_lineas': {
      datos: { lineaIds: string[] };
      respuesta: { lineas: Array<{ lineaId: string; ingredientes: IngredientePreparado[] }> };
    };
  }
}
