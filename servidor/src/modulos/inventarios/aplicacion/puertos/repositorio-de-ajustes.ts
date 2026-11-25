import type { CausaDeAjuste, EstadoDeAjuste } from '../../dominio/ajuste.js';

/** Una línea de un ajuste tal como se guarda (§5.17). */
export interface LineaDeAjusteGuardada {
  id: string;
  /** Desde 1, como se escribió. */
  orden: number;
  articuloId: string;
  loteId: string | null;
  /** Diezmilésimas de la unidad base, con signo. */
  cantidad: bigint;
  causa: CausaDeAjuste;
  movimientoDeOrigenId: string | null;
  soporteNumero: string | null;
  soporteArchivoId: string | null;
  /** Centavos: el costo escrito de un sobrante mientras espera, y el del movimiento una vez aprobado. */
  costoTotal: bigint | null;
  requiereFactura: boolean;
  observacion: string | null;
}

export interface AjusteGuardado {
  id: string;
  numero: number;
  fecha: string;
  bodegaId: string;
  estado: EstadoDeAjuste;
  /** Quien lo registró (para la separación de funciones); nulo si se perdió. */
  creadoPor: string | null;
  observaciones: string | null;
  lineas: LineaDeAjusteGuardada[];
}

export interface CambioDeEstadoDeAjuste {
  usuarioId: string;
  ahora: Date;
  /** El motivo del rechazo o de la anulación. */
  motivo?: string;
}

export interface CostoDeLinea {
  /** Centavos, en positivo. */
  costoTotal: bigint;
  requiereFactura: boolean;
}

/** Guarda los ajustes y sus líneas. La seguridad por bodega (RLS) limita lo que cada usuario encuentra. */
export interface RepositorioDeAjustes {
  agregar(ajuste: AjusteGuardado): Promise<void>;
  /** Nulo si no existe o la bodega no es de las que el usuario ve. Con `bloquear`, toma la fila hasta el fin de la transacción. */
  buscar(id: string, opciones?: { bloquear?: boolean }): Promise<AjusteGuardado | null>;
  aprobar(id: string, cambio: CambioDeEstadoDeAjuste): Promise<void>;
  rechazar(id: string, cambio: CambioDeEstadoDeAjuste): Promise<void>;
  anular(id: string, cambio: CambioDeEstadoDeAjuste): Promise<void>;
  /** Al aprobar: el costo del movimiento y si la línea exige factura. */
  completarLinea(lineaId: string, costo: CostoDeLinea): Promise<void>;
  /** Pone (o quita, con `null`) el archivo del soporte de una línea. */
  ponerSoporte(lineaId: string, archivoId: string | null): Promise<void>;
  /** El documento del kardex que generó el ajuste al aprobarse. */
  documentoDelAjuste(ajusteId: string): Promise<string | null>;
}
