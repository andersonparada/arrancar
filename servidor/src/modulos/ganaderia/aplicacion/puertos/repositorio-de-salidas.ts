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
  /** Los documentos que respaldan ventas vigentes, también las de fincas que el operador no ve (solo ids). */
  respaldosUsados(): Promise<RespaldoUsado[]>;
}

/** El documento ligado a una venta de ganado vigente. */
export interface RespaldoUsado {
  ventaId: string;
  modulo: ModuloDeDocumentoDeVenta;
  documentoId: string;
  facturaId: string | null;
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
