import type { ClaseDeMedio, PartidaDelTurno } from '../../dominio/esperado-del-turno.js';
import type { MovimientoDeCaja } from '../../dominio/movimiento-de-caja.js';
import type { FiltroDeMovimientos, MovimientoDeCajaDto } from '../dto/movimiento.dto.js';

/** Guarda y recupera los movimientos de caja. La seguridad por empresa y por alcance (RLS) limita lo que se ve. */
/** Con qué contenido y quién usó ya una clave de idempotencia; el hash es nulo en los movimientos anteriores a él. */
export interface MovimientoPrevio {
  id: string;
  hashDelContenido: string | null;
  creadoPor: string | null;
}

export interface RepositorioDeMovimientos {
  agregar(movimiento: MovimientoDeCaja): Promise<void>;
  /** Guarda el movimiento salvo que su clave ya esté usada (otra transacción ganó la carrera): entonces `false`. */
  agregarSiLaClaveEsNueva(movimiento: MovimientoDeCaja): Promise<boolean>;
  /** Busca el movimiento y toma su bloqueo hasta el fin de la transacción. */
  bloquear(id: string): Promise<MovimientoDeCaja | null>;
  /** El movimiento que ya se registró con esa clave de idempotencia (doble toque), si existe. */
  previoDeLaClave(clave: string): Promise<MovimientoPrevio | null>;
  guardarConfirmacion(movimiento: MovimientoDeCaja): Promise<void>;
  guardarAnulacion(movimiento: MovimientoDeCaja, anulacion: { anuladoPor: string; motivo: string }): Promise<void>;
}

/** Lecturas de movimientos para pantallas: solo los de las cajas que el operador ve. */
export interface ConsultasDeMovimientos {
  listar(filtro: FiltroDeMovimientos): Promise<MovimientoDeCajaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no ve su caja. */
  obtener(movimientoId: string): Promise<MovimientoDeCajaDto>;
}

export interface MedioDeCaja {
  id: string;
  clase: ClaseDeMedio;
  activo: boolean;
}

export interface ConceptoDeCaja {
  id: string;
  tipo: 'ingreso' | 'gasto';
  activo: boolean;
  /** «Efectivo en tránsito» lo pone el sistema: no sirve en los movimientos que escribe una persona. */
  esDeSistema?: boolean;
}

/** Los medios de pago y conceptos que usa la caja (de la empresa del operador). */
export interface CatalogoDeCaja {
  medio(id: string): Promise<MedioDeCaja | null>;
  concepto(id: string): Promise<ConceptoDeCaja | null>;
  /** El concepto de ingreso «Efectivo en tránsito» con que nace el reflejo de un traslado o lo que vuelve de un rechazo; se crea la primera vez. */
  conceptoDeTransito(): Promise<string>;
}

/** Todo lo vigente que entra y sale de un turno, agrupado por origen y medio (§5.2). */
export interface PartidasDelTurno {
  de(turnoId: string): Promise<PartidaDelTurno[]>;
}

/** Lo que Inventarios necesita para recibir la compra pagada con la caja (§7.3). */
export interface DatosDeCompraSinFactura {
  movimientoId: string;
  fecha: string;
  bodegaId: string;
  proveedorLibre: string;
  fotoArchivoId: string | null;
  renglones: { articuloId: string; cantidad: string; costoEnCentavos: number }[];
}

/** La orden a Inventarios de entrada por «compra sin factura»; corre dentro de la transacción de la caja. */
export interface ComprasDeInventarioDesdeCaja {
  registrar(datos: DatosDeCompraSinFactura): Promise<{ documentoId: string }>;
}

/** Qué funciones tiene encendidas la empresa (§24.3). */
export interface FuncionesDeEmpresa {
  /** Con Inventarios activo en la cuenta y el control de existencias encendido en la empresa (§24.2). */
  controlaExistencias(cuentaId: string): Promise<boolean>;
  /** Si el módulo Bancos está activo en la cuenta: con él, el depósito de caja se confirma en Bancos. */
  bancosActivo(cuentaId: string): Promise<boolean>;
  /** Si la empresa activa tiene encendida la caja con turnos (lee su fila con la transacción en curso; sin fila, no). */
  cajaEncendida(): Promise<boolean>;
}

/** Los comprobantes (PDF o foto) que respaldan los movimientos: cada uno se usa en un solo movimiento (R-17). */
export interface ComprobantesDeMovimientos {
  /**
   * Reclama el comprobante para el movimiento que se está registrando: debe ser de la empresa, haberse subido para
   * movimientos de caja y no respaldar ya otro. Si es nulo no hay nada que revisar.
   * @throws ComprobanteNoValido
   */
  exigirNuevo(archivoId: string | null): Promise<void>;
}
