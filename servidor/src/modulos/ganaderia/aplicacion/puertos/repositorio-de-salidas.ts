import type { Baja, BajaId } from '../../dominio/baja.js';
import type { Compra, CompraId } from '../../dominio/compra.js';
import type { ModuloDeDocumentoDeVenta } from '../../dominio/tipos-de-salida.js';
import type { Venta, VentaId } from '../../dominio/venta.js';

/** Guarda y recupera las compras de ganado. La seguridad por empresa y por finca (RLS) limita lo que se ve. */
export interface RepositorioCompras {
  buscar(id: CompraId): Promise<Compra | null>;
  agregar(compra: Compra): Promise<void>;
  /** Escribe la anulación. */
  guardar(compra: Compra): Promise<void>;
}

/** Guarda y recupera las ventas de ganado. La seguridad por empresa y por finca (RLS) limita lo que se ve. */
export interface RepositorioVentas {
  buscar(id: VentaId): Promise<Venta | null>;
  agregar(venta: Venta): Promise<void>;
  /** Escribe la anulación y el documento ligado. */
  guardar(venta: Venta): Promise<void>;
  /** La venta vigente ligada a ese documento, entre las que el operador ve. */
  buscarPorDocumento(modulo: ModuloDeDocumentoDeVenta, documentoId: string): Promise<Venta | null>;
  /** Como `buscarPorDocumento`, por la factura que respalda el documento, se haya ligado desde cualquier módulo. */
  buscarPorFactura(facturaId: string): Promise<Venta | null>;
  /** Los documentos del módulo que ya respaldan una venta vigente. */
  documentosLigados(modulo: ModuloDeDocumentoDeVenta): Promise<string[]>;
  /** Las facturas del Libro de ventas que ya respaldan una venta vigente. */
  facturasLigadas(): Promise<string[]>;
}

/** Guarda y recupera las bajas. La seguridad por empresa y por la finca del animal (RLS) limita lo que se ve. */
export interface RepositorioBajas {
  buscar(id: BajaId): Promise<Baja | null>;
  agregar(baja: Baja): Promise<void>;
  /** Escribe la anulación. */
  guardar(baja: Baja): Promise<void>;
  /** Las bajas vigentes de una venta, entre las que el operador ve. */
  vigentesDeLaVenta(ventaId: string): Promise<Baja[]>;
}
