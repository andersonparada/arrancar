import type { EstadoDeDocumento, TipoDeDocumento } from '../../dominio/tipos-de-documento.js';
import type { EstadoDeLaCarga } from '../puertos/puertos-de-saldos-iniciales.js';

/** Lo que llega para cargar o corregir un saldo inicial; el dinero va como texto en quetzales. */
export interface SolicitudDeSaldoInicial {
  proveedorId: string;
  tipo: TipoDeDocumento;
  serie: string | null;
  numero: string;
  /** `AAAA-MM-DD`. */
  fechaEmision: string;
  /** `null` = la propuesta de siempre; prohibido en una nota de crédito. */
  vencimiento: string | null;
  total: string;
  /** Todas las retenciones del documento; sin dato, cero. */
  retenciones?: string;
  /** La parte de las retenciones que la empresa todavía no practicó; sin dato, cero. */
  retencionesPorPracticar?: string;
  /** Lo que falta pagarle al proveedor al corte, sin retenciones. */
  saldoPendiente: string;
  referencia: string | null;
  tieneActivoFijo?: boolean;
  /** La moneda del documento (el dinero va en ella); quetzales si falta. Otra requiere Multimoneda activo. */
  moneda?: string;
  /** Acepta el tipo de un día anterior al del corte si ese día no se publicó (si no, pide confirmar). */
  confirmarTipoAnterior?: boolean;
}

/** Lo que dejaron las notas posteriores que citan un saldo inicial sin estar enlazadas a él. */
export interface NotasPosterioresDto {
  notasDeCredito: number;
  /** El saldo a favor que dejan, en quetzales con dos decimales. */
  saldoLibre: string;
  notasDeDebito: number;
}

/** Un saldo inicial tal como lo ve la ventana de Administración. El dinero va como texto con dos decimales. */
export interface SaldoInicialDto {
  id: string;
  proveedorId: string;
  proveedorNombre: string;
  proveedorNit: string | null;
  tipo: TipoDeDocumento;
  serie: string | null;
  numero: string;
  referencia: string | null;
  fechaEmision: string;
  vencimiento: string | null;
  /** La moneda de todos los montos de la ficha. */
  moneda: string;
  /** Quetzales por unidad de `moneda` (el de la fecha de corte); `"1"` en quetzales. */
  tipoDeCambio: string;
  /** Total y retenciones en quetzales (los fiscales); iguales a los de arriba si la moneda es GTQ. */
  totalEnQuetzales: string;
  retencionesEnQuetzales: string;
  total: string;
  retenciones: string;
  retencionesPorPracticar: string;
  /** Lo que faltaba pagar en la fecha de inicio. */
  saldoPendiente: string;
  /** Pagos y notas anteriores a la fecha de inicio (derivado). */
  anterioresAlInicio: string;
  /** Lo que se debe hoy, tras notas y pagos. */
  saldo: string;
  estado: EstadoDeDocumento;
  tieneActivoFijo: boolean;
  creadoEn: string;
  /**
   * Las notas del libro que citan esta factura como «del sistema anterior» y quedaron libres porque se registraron antes
   * de cargarla (no se enlazan solas: se aplican en Notas de crédito). Todo en cero si no hay.
   */
  notasPosteriores: NotasPosterioresDto;
  /** Carga abierta, completado (no autorizado) y sin movimientos; el permiso lo mira el cliente. */
  puedeCorregir: boolean;
  puedeEliminar: boolean;
  /** Solo al crear o corregir: avisos que no bloquean (corte que no es fin de mes en moneda extranjera). */
  avisos?: string[];
}

export interface PaginaDeSaldosInicialesDto {
  carga: EstadoDeLaCarga;
  elementos: SaldoInicialDto[];
  total: number;
  pagina: number;
  limite: number;
}
