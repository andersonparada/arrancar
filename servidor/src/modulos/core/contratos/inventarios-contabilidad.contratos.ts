/**
 * Los eventos de `inventarios` que nacieron para contabilizar (`docs/modulos/diseno-contabilidad.md` §CT-INV.5). El dinero va
 * en centavos enteros.
 */
import type { DatosComunes, RenglonDeEvento } from './inventarios.contratos.js';

/** Los tipos de inventario del reporte semestral de la SAT: también son llave de las cuentas en Contabilidad. */
export const TIPOS_DE_INVENTARIO = [
  'mercaderia',
  'materia_prima',
  'suministros',
  'producto_en_proceso',
  'producto_terminado',
  'repuestos',
  'empaques',
] as const;

export interface DatosDeDocumentoAnuladoDeInventario {
  empresaId: string;
  documentoId: string;
  clase: string;
  numero: number;
  /** La del documento (desde la versión 2). */
  fecha?: string;
  moduloDeOrigen?: string | null;
  destino?: string | null;
}

/** Una venta que sacó mercadería, o su devolución: la ordenó otro módulo, con su documento de origen. */
export type DatosDeSalidaPorVenta = DatosComunes & {
  moduloDeOrigen: string | null;
  origenDocumentoId: string | null;
};

export type DatosDeDevolucionDeVenta = Omit<DatosDeSalidaPorVenta, 'renglones'> & {
  renglones: (RenglonDeEvento & {
    movimientoDeSalidaId: string;
    documentoDeSalidaId: string;
    /** El de la salida que se devuelve: el costo de ventas se acredita donde se cargó. */
    tipoDeInventarioOriginal: string;
  })[];
};

export type DatosDeDevolucionDeObraDeInventario = Omit<DatosComunes, 'renglones'> & {
  activoFijoId: string;
  renglones: (RenglonDeEvento & { movimientoDeSalidaId: string })[];
};

/** Un renglón de saldo inicial de la carga. */
export interface DatosDeSaldoInicialDeInventario {
  empresaId: string;
  movimientoId: string;
  documentoId: string;
  articuloId: string;
  tipoDeInventario: string;
  fecha: string;
  costoCentavos: number;
  /** Solo en una corrección: el renglón que este reemplaza. */
  movimientoAnteriorId?: string;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    'inventarios.salida_por_venta': DatosDeSalidaPorVenta;
    'inventarios.devolucion_de_venta': DatosDeDevolucionDeVenta;
    'inventarios.devolucion_de_obra': DatosDeDevolucionDeObraDeInventario;
    'inventarios.saldo_inicial_registrado': DatosDeSaldoInicialDeInventario;
    'inventarios.saldo_inicial_corregido': DatosDeSaldoInicialDeInventario;
    'inventarios.saldo_inicial_eliminado': DatosDeSaldoInicialDeInventario;
  }
}
