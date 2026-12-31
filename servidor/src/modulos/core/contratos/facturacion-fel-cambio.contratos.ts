/**
 * Cambiar de certificador o volver al portal (FEL-C14, §8.7) y lo que sigue disponible con Factura electrónica apagada.
 */
import type { ArchivoDeFactura } from './facturacion-fel-ordenes.contratos.js';
import './mediador.contratos.js';

/** Una forma de venta que certifica por la conexión por la que se pregunta. */
export interface FormaQueCertifica {
  nombre: string;
  tipoDte: string;
  activa: boolean;
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    'facturacion-fel.formas_de_la_conexion': {
      datos: { conexionId: string };
      respuesta: FormaQueCertifica[] | null;
    };
    /** Pedidos por esa conexión que aún no se entregan: su factura todavía no se ha pedido. */
    'facturacion-fel.pedidos_sin_entregar': { datos: { conexionId: string }; respuesta: number | null };
    /** El XML guardado se baja siempre, también con Factura electrónica apagada (§3.4). */
    'facturacion-fel.xml_guardado': {
      datos: { recurso: string; documentoId: string };
      respuesta: ArchivoDeFactura | null;
    };
  }
  interface AvisosEntreModulos {
    /** Todo lo que certificaba la anterior pasa a la nueva. */
    'facturacion-fel.conexion_reemplazada': { anteriorId: string; nuevaId: string };
    /** La empresa vuelve al portal: por esa conexión ya no se vende. */
    'facturacion-fel.conexion_abandonada': { conexionId: string };
  }
}
