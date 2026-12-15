import type { EstadoDeDocumento, TipoDeDocumento } from './tipos';

/** Cómo está la carga inicial de la empresa: sin fecha de inicio no se carga; cerrada, ya no se agrega ni corrige. */
export interface EstadoDeLaCarga {
  fechaDeInicio: string | null;
  cerrada: boolean;
}

/** Lo que se manda para cargar o corregir un saldo inicial; el dinero va como texto en quetzales. */
export interface DatosDeSaldoInicial {
  proveedorId: string;
  tipo: TipoDeDocumento;
  serie: string | null;
  numero: string;
  referencia: string | null;
  fechaEmision: string;
  vencimiento: string | null;
  total: string;
  retenciones: string;
  retencionesPorPracticar: string;
  saldoPendiente: string;
  tieneActivoFijo: boolean;
  /** La moneda de los montos; sin ella, quetzales. Otra requiere Multimoneda. */
  moneda?: string;
  /** Acepta el tipo de un día anterior al de la fecha de corte si ese día no se publicó. */
  confirmarTipoAnterior?: boolean;
}

/** Un saldo inicial tal como lo manda el servidor, con lo que se puede hacer con él. */
export interface SaldoInicial extends DatosDeSaldoInicial {
  id: string;
  proveedorNombre: string;
  proveedorNit: string | null;
  /** Pagos y notas anteriores a la fecha de inicio. */
  anterioresAlInicio: string;
  /** Lo que se debe hoy, tras notas y pagos. */
  saldo: string;
  estado: EstadoDeDocumento;
  /** La moneda de todos los montos de la ficha. */
  moneda: string;
  /** Quetzales por unidad de `moneda` (el de la fecha de corte); `"1"` en quetzales. */
  tipoDeCambio: string;
  /** Total y retenciones en quetzales (los fiscales). */
  totalEnQuetzales: string;
  retencionesEnQuetzales: string;
  creadoEn: string;
  /** Notas del libro que citan esta factura y quedaron libres por registrarse antes de cargarla. */
  notasPosteriores: NotasPosteriores;
  puedeCorregir: boolean;
  puedeEliminar: boolean;
  /** Solo al crear o corregir: avisos que no bloquean (corte que no es fin de mes en moneda extranjera). */
  avisos?: string[];
}

/** Lo que dejaron las notas posteriores que citan un saldo inicial sin estar enlazadas a él (todo en cero si no hay). */
export interface NotasPosteriores {
  notasDeCredito: number;
  /** El saldo a favor que dejan, en quetzales. */
  saldoLibre: string;
  notasDeDebito: number;
}

export interface PaginaDeSaldosIniciales {
  carga: EstadoDeLaCarga;
  elementos: SaldoInicial[];
  total: number;
  pagina: number;
  limite: number;
}

export interface TotalesDelCuadre {
  documentos: number;
  cargos: string;
  notasAFavor: string;
  /** Cargos menos notas a favor; puede ser negativo (saldo deudor). */
  neto: string;
  retencionesPorPracticar: string;
  /** Cuántos saldos iniciales vigentes tienen notas posteriores libres que citan su factura. */
  saldosConNotasPosteriores: number;
}

export interface CuadreDeProveedor extends TotalesDelCuadre {
  proveedorId: string;
  proveedorNombre: string;
  proveedorNit: string | null;
}

export interface CuadreDeSaldosIniciales {
  carga: EstadoDeLaCarga;
  proveedores: CuadreDeProveedor[];
  general: TotalesDelCuadre;
}

export interface ConsultaDeSaldosIniciales {
  proveedorId?: string;
  pagina?: number;
  limite?: number;
}

/** Un proveedor para escoger en la ventana; `activo` falso solo se ve si es el que ya tenía el saldo. */
export interface ProveedorParaSaldo {
  id: string;
  nombre: string;
  activo: boolean;
}
