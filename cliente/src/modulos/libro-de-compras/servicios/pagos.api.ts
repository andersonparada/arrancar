import { clienteHttp, type ArchivoDescargado, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type FormaDePago = 'efectivo' | 'banco' | 'propietario' | 'por_aclarar';
export type FormaGuardada = FormaDePago | 'contador';
export type FormaDeAclarar = Exclude<FormaDePago, 'por_aclarar'> | 'contador';
export type SituacionDePago = 'pagada' | 'sin_pagar' | 'por_aclarar' | 'le_deben';
export type SentidoDelPago = 'pago' | 'devolucion';
export type TratoDeLaRetencion = 'absorbida' | 'por_cobrar';
export type MedioDelTercero = 'banco' | 'efectivo';
export type ImpuestoRetenido = 'iva' | 'isr';
export type OrigenDelEfectivo = 'guardado' | 'turno';

/** Lo que se contesta de un pago; el monto lo calcula el servidor. */
export interface DatosDelPago {
  forma: FormaDePago;
  fecha: string | null;
  sinRetener: ImpuestoRetenido[];
  tratoDeLaRetencion: TratoDeLaRetencion | null;
  movimientoBancarioId: string | null;
  medioDelTercero: MedioDelTercero | null;
  /** Solo se pregunta si la empresa lleva dinero guardado y además cajas con turno. */
  origenDelEfectivo?: OrigenDelEfectivo | null;
  observacion: string | null;
}

export type RespuestaDePago = ({ situacion: 'pagada' } & DatosDelPago) | { situacion: 'pendiente' };

export type RespuestaDelDinero =
  { respuesta: 'pendiente' | 'nunca_se_pago' } | { respuesta: 'devuelto'; devolucion: DatosDelPago };

export interface ResumenDelPago {
  situacion: SituacionDePago;
  forma: FormaGuardada | null;
}

/** Solo las filas de «Compras ya pagadas» lo traen: si está pagada y con qué. */
export interface ConPago {
  pago?: ResumenDelPago;
}

/** Obligatorio al anular si la factura tiene pagos anotados. */
export interface ConDinero {
  dinero?: RespuestaDelDinero;
}

export interface PagoDeCompra {
  id: string;
  sentido: SentidoDelPago;
  forma: FormaGuardada;
  fecha: string;
  monto: string;
  retencionNoPracticada: string;
  tratoDeLaRetencion: TratoDeLaRetencion | null;
  movimientoBancarioId: string | null;
  sinBancarizar: boolean;
  conDineroGuardado: boolean;
  /** La salida o la entrada la hizo el sistema; sin ella, con `conDineroGuardado`, se anotó a mano. */
  conMovimientoGuardado: boolean;
  /** El movimiento enlazado, si quien consulta puede ver Bancos. */
  movimiento?: MovimientoDisponible;
  /** Pago en efectivo anterior al primer conteo del dinero guardado. */
  antesDelPrimerConteo?: boolean;
  observacion: string | null;
}

export interface PagosDeUnDocumento {
  situacion: SituacionDePago;
  /** Positivo se debe; negativo, el proveedor debe. */
  saldo: string;
  pagos: PagoDeCompra[];
}

export interface MovimientoDisponible {
  id: string;
  fecha: string;
  tipo: 'cheque' | 'debito' | 'credito';
  numero: string | null;
  cuenta: string;
  beneficiario: string | null;
  concepto: string;
  monto: string;
  disponible: string;
  /** El cheque no está a nombre del proveedor de la compra: se avisa y se deja guardar. */
  aviso?: string;
}

/** El día del pago y el proveedor de la compra que se paga. */
export interface DeLaCompra {
  fecha?: string;
  proveedorId?: string | undefined;
}

export interface OpcionesDePago {
  tipoDePersona: 'individual' | 'juridica' | null;
  movimientos: MovimientoDisponible[];
  /** Quedaron movimientos fuera de la lista: se encuentran buscando. */
  hayMas: boolean;
  /** Bancos está activo, pero el usuario no puede ver sus movimientos. */
  sinAccesoAlBanco: boolean;
  /** Para el efectivo: si la empresa lleva dinero guardado, si además tiene turnos y si este usuario puede sacarlo. */
  dineroGuardado: { lleva: boolean; conCajas: boolean; puedeSacar: boolean; antesDelPrimerConteo?: boolean };
}

export interface CompraPagada {
  documentoId: string;
  proveedorId: string;
  proveedorNombre: string;
  serie: string | null;
  numero: string;
  fechaEmision: string;
  fechaDePago: string | null;
  forma: FormaGuardada | null;
  usuarioId: string | null;
  usuarioNombre: string | null;
  total: string;
  saldo: string;
  situacion: SituacionDePago;
  sinBancarizar: boolean;
}

export interface ListaDeComprasPagadas {
  filas: CompraPagada[];
  total: string;
  usuarios: { id: string; nombre: string }[];
}

export interface ConsultaDeComprasPagadas {
  mes?: string;
  forma?: FormaGuardada;
  usuarioId?: string;
  situacion?: SituacionDePago;
  sinBancarizar?: 'true';
  [clave: string]: string | undefined;
}

interface Anotado {
  pagoId: string;
  avisos: string[];
}

const DOCUMENTOS = '/libro-de-compras/documentos';
const PAGOS = '/libro-de-compras/pagos';
const LISTA = '/libro-de-compras/compras-pagadas';

/** «Compras ya pagadas»: los pagos de cada factura y la lista de control. */
export class ApiPagos {
  constructor(private readonly http: ClienteHttp) {}

  consultar(documentoId: string) {
    return this.http.obtener<PagosDeUnDocumento>(`${DOCUMENTOS}/${documentoId}/pagos`);
  }

  /** «Ya se pagó» (`pago`) o «Ya me lo devolvió» (`devolucion`). */
  anotar(documentoId: string, sentido: SentidoDelPago, datos: DatosDelPago) {
    const ruta = sentido === 'pago' ? 'pagos' : 'devoluciones';
    return this.http.crear<Anotado>(`${DOCUMENTOS}/${documentoId}/${ruta}`, datos);
  }

  aclarar(pagoId: string, datos: Record<string, unknown>) {
    return this.http.crear<Anotado>(`${PAGOS}/${pagoId}/aclarar`, datos);
  }

  corregir(pagoId: string, cuerpo: { datos: DatosDelPago; motivo: string; salidaAManoAnulada?: true }) {
    return this.http.crear<Anotado>(`${PAGOS}/${pagoId}/corregir`, cuerpo);
  }

  quitar(pagoId: string, motivo: string) {
    return this.http.crear<{ avisos: string[] }>(`${PAGOS}/${pagoId}/quitar`, { motivo });
  }

  opciones(sentido: SentidoDelPago, buscar = '', de: DeLaCompra = {}) {
    const { fecha, proveedorId } = de;
    const consulta = { sentido, buscar: buscar || undefined, fecha: fecha || undefined, proveedorId };
    return this.http.obtener<OpcionesDePago>('/libro-de-compras/opciones-de-pago', consulta);
  }

  listar(consulta: ConsultaDeComprasPagadas) {
    return this.http.obtener<ListaDeComprasPagadas>(LISTA, consulta);
  }

  exportar(consulta: ConsultaDeComprasPagadas): Promise<ArchivoDescargado> {
    return this.http.descargar(`${LISTA}/exportar`, consulta);
  }
}

export const apiPagos = new ApiPagos(clienteHttp);
