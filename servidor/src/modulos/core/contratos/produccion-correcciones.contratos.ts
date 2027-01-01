import type {} from '../eventos/bus-eventos.js';
import type { PoliticaDelCostoEnEvento } from './inventarios-costos.contratos.js';
import type { RepartoDeAjusteDeCosto } from './inventarios-produccion.contratos.js';

/** Lo de cada entrada cuyo valor o cantidad cambió: además del reparto, el costo fijo de lo que entró o salió. */
export interface RepartoDeCorreccion extends RepartoDeAjusteDeCosto {
  /** Con signo: positivo si entró a la bodega, negativo si salió; cero si solo cambió de costo. */
  costoDeLaCantidadCentavos: number;
}

/** Se aprobó una corrección de peso: a qué fue el cambio de costo. La suma de todo es cero. */
export interface DatosDePesoCorregido extends PoliticaDelCostoEnEvento {
  empresaId: string;
  correccionId: string;
  ordenId: string;
  numero: number;
  /** La del documento del kardex. */
  fecha: string;
  /** El documento del kardex: lo usa quien reparte su ajuste a lo que ya consumió esas entradas. */
  documentoDeInventarioId: string;
  entradas: RepartoDeCorreccion[];
}

export interface DatosDeCorreccionDePesoAnulada {
  empresaId: string;
  correccionId: string;
  ordenId: string;
  /** La de la corrección que se deshace. */
  fecha: string;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'produccion.correccion_de_peso_aprobada': DatosDePesoCorregido;
    'produccion.correccion_de_peso_anulada': DatosDeCorreccionDePesoAnulada;
  }
}

/** Una línea del grupo «Correcciones de peso» del reporte «Ajustes y faltantes»: un corte o un lote anulado. */
export interface CorreccionDePesoDelReporte {
  tipo: 'correccion' | 'lote_anulado';
  /** El de la corrección, o el del lote anulado. */
  numero: number;
  lote: number;
  fecha: string;
  articulo: string;
  cantidad: string;
  /** Nulo al anular un lote, que no lleva boleta. */
  tieneBoleta: boolean | null;
  /** Quién la pidió y quién la aprobó, o quién anuló el lote, con sus marcas y su motivo. */
  quien: string;
  /** La corrección que se deshizo al anular el lote. */
  anulada: boolean;
  /** Lo que cambió el costo del corte, en centavos; solo si quien pregunta ve costos y la corrección sigue vigente. */
  efectoCentavos: number | null;
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    'inventarios.correcciones_de_peso': {
      /** `paraExportar`: va a un Excel, que pide además el permiso de exportar de quien las tiene. */
      datos: { desde: string; hasta: string; paraExportar?: boolean };
      respuesta: CorreccionDePesoDelReporte[];
    };
  }
}
