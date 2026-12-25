import type { OrigenDeAsignacion, OrigenDeCompra } from '../../dominio/asignacion.js';

/** Lo que el operador puede hacer con el módulo dueño del origen: sin él no se ofrece ni se asigna. */
export type AccesoAlOrigen = 'permitido' | 'sin_permiso' | 'modulo_apagado';

/**
 * Quién mira (S-2): asignar y ver asignaciones exige `cultivos.costos.ver` y, según el origen, el `.ver` del Libro de
 * compras o de Bancos (con el módulo activo en la cuenta).
 */
export interface VistaDeAsignaciones {
  verCostos: boolean;
  libro: AccesoAlOrigen;
  bancos: AccesoAlOrigen;
  /** Los contratos de Parcelas: la renta en especie se devenga contra uno. */
  contratos: AccesoAlOrigen;
}

/** Una recomendación o dato que no impide asignar. */
export interface AvisoDeAsignacion {
  codigo: string;
  mensaje: string;
  /** La fecha del origen cuando se movió al primer período abierto. */
  fechaOriginal?: string;
}

export interface SolicitudDeAsignacion {
  origen: OrigenDeCompra;
  /** Línea del libro o movimiento de Bancos, según el origen. */
  origenId: string;
  /** El ciclo destino; sin él va a la bolsa común de `localidadId`. */
  cicloId: string | null;
  localidadId: string | null;
  rubroId: string;
  /** En quetzales como texto (`"125.50"`). */
  monto: string;
  observaciones: string | null;
}

/** Una renta en especie del mes (`diseno-cultivos.md` §5.11): el monto sale de cantidad × valor de mercado. */
export interface SolicitudDeRentaEnEspecie {
  contratoId: string;
  /** El ciclo destino; sin él va a la bolsa común de `localidadId`. */
  cicloId: string | null;
  localidadId: string | null;
  rubroId: string;
  /** Cualquier día del mes que se devenga. */
  mes: string;
  /** En la unidad del contrato o, en porcentaje, en la unidad base del artículo; hasta 4 decimales. */
  cantidad: string;
  articuloId: string;
  /** Valor de mercado de una unidad, en quetzales con hasta 6 decimales. */
  valorUnitario: string;
  /** Confirma que el artículo es distinto al de las rentas vigentes del contrato. */
  confirmarArticuloDistinto?: boolean;
  observaciones: string | null;
}

export interface FiltrosDeAsignaciones {
  cicloId?: string;
  localidadId?: string;
  desde?: string;
  hasta?: string;
  incluirAnuladas?: boolean;
  /** Solo las de la bolsa común. */
  soloBolsa?: boolean;
}

/** Una asignación tal como se ve en pantalla. El dinero va como texto. */
export interface AsignacionDto {
  id: string;
  anio: number;
  numero: number;
  fecha: string;
  fechaDelOrigen: string;
  localidadId: string;
  cicloId: string | null;
  cicloCodigo: string | null;
  rubroId: string;
  rubroNombre: string;
  origen: OrigenDeAsignacion;
  lineaDeDocumentoId: string | null;
  documentoDeCompraId: string | null;
  movimientoBancarioId: string | null;
  conceptoDeGastoId: string | null;
  conceptoBancarioId: string | null;
  /** Solo en la renta en especie. */
  contratoId: string | null;
  mes: string | null;
  cantidad: string | null;
  articuloId: string | null;
  valorUnitario: string | null;
  /** Lo pactado al devengar la renta. */
  formaDeRenta: string | null;
  periodicidad: string | null;
  porcentajeDeCosecha: string | null;
  /** La unidad en que va `cantidad` y por la que se da `valorUnitario`. */
  unidad: string | null;
  monto: string;
  observaciones: string | null;
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  avisos: AvisoDeAsignacion[];
}

export interface FiltrosPorAsignar {
  desde?: string;
  hasta?: string;
  proveedorId?: string;
  conceptoId?: string;
}

/** Una línea de una compra con saldo por asignar. */
export interface LineaPorAsignarDto {
  lineaId: string;
  documentoId: string;
  numeroDeLinea: number;
  documento: string;
  fecha: string;
  proveedorNombre: string;
  conceptoId: string;
  conceptoNombre: string;
  descripcion: string | null;
  costo: string;
  asignado: string;
  porAsignar: string;
  sinFactura: boolean;
  /**
   * Cómo se ofrece «ya está contado» (CU-5g): `principal` en una compra de antes del inicio (no se puede asignar),
   * `enlace` en una de los primeros meses, o `null` si no se ofrece.
   */
  yaContado: OfertaDeYaContado;
}

export type OfertaDeYaContado = 'principal' | 'enlace' | null;

/** La línea tal como la lee la consulta, antes de decir si se puede marcar. */
export type LineaLeidaPorAsignar = Omit<LineaPorAsignarDto, 'yaContado'>;

/** Un movimiento de egreso de Bancos con saldo por asignar. */
export interface MovimientoPorAsignarDto {
  movimientoId: string;
  fecha: string;
  cuentaNombre: string;
  beneficiario: string | null;
  referencia: string | null;
  conceptoId: string;
  conceptoNombre: string;
  monto: string;
  asignado: string;
  porAsignar: string;
}

/** La bandeja: lo que se ofrece de cada módulo y el aviso fijo de deducibilidad para lo que no tiene factura. */
export interface BandejaPorAsignarDto {
  lineas: LineaPorAsignarDto[];
  movimientos: MovimientoPorAsignarDto[];
  /** Qué partes se ofrecen: una que el operador no puede ver o cuyo módulo está apagado no se ofrece. */
  ofrece: { libro: boolean; bancos: boolean };
  avisoSinFactura: string;
}
