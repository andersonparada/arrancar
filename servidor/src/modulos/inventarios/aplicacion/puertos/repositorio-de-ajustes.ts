import type { CausaDeAjuste, EstadoDeAjuste, OrigenDeAjuste } from '../../dominio/ajuste.js';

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
  /** La fecha del acta o de la denuncia. */
  soporteFecha: string | null;
  /** Centavos: el costo escrito de un sobrante mientras espera, y el del movimiento una vez aprobado. */
  costoTotal: bigint | null;
  requiereFactura: boolean;
  observacion: string | null;
  /** Solo para el `insert` de un faltante que nace aprobado con su acta: así varias líneas comparten el archivo. */
  conSoporte?: boolean;
}

export interface AjusteGuardado {
  id: string;
  numero: number;
  fecha: string;
  bodegaId: string;
  origen: OrigenDeAjuste;
  /** El conteo físico que lo originó; solo con origen `conteo`. */
  conteoId: string | null;
  estado: EstadoDeAjuste;
  /** Quien lo registró (para la separación de funciones); nulo si se perdió. */
  creadoPor: string | null;
  observaciones: string | null;
  lineas: LineaDeAjusteGuardada[];
  /** Solo para el `insert` de un ajuste que nace aprobado (venta anulada): la base no admite que espere (S-01). */
  aprobacion?: CambioDeEstadoDeAjuste;
}

export interface CambioDeEstadoDeAjuste {
  usuarioId: string;
  ahora: Date;
  /** El motivo del rechazo o de la anulación. */
  motivo?: string;
}

export interface AprobacionDeAjuste extends CambioDeEstadoDeAjuste {
  /** El dueño aprobó lo que él mismo registró. */
  porElDueno?: boolean | undefined;
}

export interface CorreccionDeLinea {
  causa: CausaDeAjuste;
  soporteNumero: string | null;
  /** Centavos; solo en un sobrante. */
  costoTotal: bigint | null;
  soporteFecha: string | null;
  soporteArchivoId: string | null;
}

export interface CostoDeLinea {
  /** Centavos, en positivo. */
  costoTotal: bigint;
  requiereFactura: boolean;
  /** Solo en un faltante; se congela al aprobar. */
  conSoporte: boolean | null;
  /** El movimiento del kardex que creó la línea. */
  movimientoId: string;
  /** Solo en la merma normal de un perecedero. */
  ivaPorConfirmar?: boolean;
  /** Solo en un error de registro que corrige un faltante: el soporte que este tenía al aprobarse (INV-SF). */
  origenConSoporte: boolean | null;
}

export interface RepartoDeMerma {
  cambios: readonly { id: string; cantidad: bigint; causa: CausaDeAjuste }[];
  /** Líneas nuevas al final del ajuste. */
  nuevas: readonly LineaDeAjusteGuardada[];
}

/** Guarda los ajustes y sus líneas. La seguridad por bodega (RLS) limita lo que cada usuario encuentra. */
export interface RepositorioDeAjustes {
  agregar(ajuste: AjusteGuardado): Promise<void>;
  /** Nulo si no existe o la bodega no es de las que el usuario ve. Con `bloquear`, toma la fila hasta el fin de la transacción. */
  buscar(id: string, opciones?: { bloquear?: boolean }): Promise<AjusteGuardado | null>;
  aprobar(id: string, cambio: AprobacionDeAjuste): Promise<void>;
  rechazar(id: string, cambio: CambioDeEstadoDeAjuste): Promise<void>;
  anular(id: string, cambio: CambioDeEstadoDeAjuste): Promise<void>;
  /** Al aprobar: el costo del movimiento y si la línea exige factura. */
  completarLinea(lineaId: string, costo: CostoDeLinea): Promise<void>;
  /** Pone (o quita, con `null`) el archivo del soporte de una línea. */
  ponerSoporte(lineaId: string, archivoId: string | null): Promise<void>;
  /**
   * Cambia de una vez la causa, el soporte y el costo escrito de una línea que todavía espera aprobación: la base revisa
   * sus restricciones en cada sentencia, así que el número y la fecha no pueden cambiar por separado.
   * @throws RecursoNoEncontrado si la línea no es del ajuste.
   */
  corregirLinea(destino: { ajusteId: string; lineaId: string }, cambio: CorreccionDeLinea): Promise<void>;
  /** Vuelve a repartir entre merma y faltante las líneas de un ajuste que espera aprobación. */
  repartirMerma(ajusteId: string, reparto: RepartoDeMerma): Promise<void>;
  /** El documento del kardex que generó el ajuste al aprobarse. */
  documentoDelAjuste(ajusteId: string): Promise<string | null>;
}
