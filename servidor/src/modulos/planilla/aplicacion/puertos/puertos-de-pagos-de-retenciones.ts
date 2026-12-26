import type {
  CoincidenciaAlPagar,
  EstadoDePagoDeRetencion,
  FormaDePagoDeRetencion,
  SeparacionDelPago,
} from '../../dominio/embargos/datos-de-pago-de-retencion.js';
import type { RenglonPorPagar } from '../../dominio/embargos/preparar-pago-de-retencion.js';

export type EntregaDelPago = 'al_beneficiario' | 'a_una_cuenta' | 'al_juzgado';

/** A quién se entrega: lo dice la orden y, en lo que no es embargo, el nombre del tercero. */
export interface DestinoDelPago {
  entrega: EntregaDelPago;
  receptor: string;
  cuentaDeEntrega: string | null;
  /** El nombre que el tercero tiene hoy, recortado como se guarda. */
  nombreDeHoy: string;
  /** La referencia `EMB-…` de un embargo. */
  referencia: string | null;
}

export interface PagoPorRegistrar {
  id: string;
  empresaId: string;
  numero: number;
  anio: number;
  descuentoId: string | null;
  localidadId: string | null;
  grupoDePagoId: string | null;
  beneficiarioId: string;
  entrega: EntregaDelPago;
  receptor: string;
  cuentaDeEntrega: string | null;
  forma: FormaDePagoDeRetencion;
  movimientoId: string | null;
  medioReal: string | null;
  pagador: string | null;
  referenciaDelMedio: string | null;
  fecha: string;
  montoCentavos: number;
  comprobanteNumero: string | null;
  comprobanteFecha: string | null;
  separacion: SeparacionDelPago;
  motivoDeSeparacion: string | null;
  coincidencias: CoincidenciaAlPagar[];
}

export interface PagoRegistrado extends PagoPorRegistrar {
  deEmbargo: boolean;
  estado: EstadoDePagoDeRetencion;
  beneficiarioNombre: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  /** Solo los de las líneas que quien consulta ve. */
  renglones: { lineaId: string; montoCentavos: number; autorizacionId: string | null }[];
  /** El pago tiene líneas de localidades o grupos que quien consulta no ve. */
  incompleto: boolean;
}

export interface FiltroDePagos {
  descuentoId: string | null;
  /** Sin permiso de ver embargos, los pagos de embargos no salen. */
  conEmbargos: boolean;
}

/** Lo que Contabilidad necesita saber del origen de un pago y que el pago no guarda. */
export interface OrigenContableDelPago {
  clase: 'embargo_alimentos' | 'embargo_comun' | 'prestamo_de_tercero' | 'cuota_sindical' | 'otro_voluntario';
  /** La referencia `EMB-…` de un embargo; nula en lo demás. */
  referencia: string | null;
}

export interface RepositorioDePagosDeRetenciones {
  /** Persona, descuentos y recibos, en ese orden: se toman antes de medir (H11). */
  bloquear(ids: { descuentoIds: string[]; lineaIds: string[] }): Promise<void>;
  destino(descuentoId: string): Promise<DestinoDelPago>;
  /** El pago y todos sus renglones en una sola instrucción. */
  guardar(pago: PagoPorRegistrar, renglones: readonly RenglonPorPagar[]): Promise<void>;
  porId(id: string): Promise<PagoRegistrado | null>;
  /** Los que el alcance deja ver, el más reciente primero; con `descuentoId`, solo los de esa orden de embargo. */
  listar(filtro: FiltroDePagos): Promise<PagoRegistrado[]>;
  /** El de un renglón del pago: en un embargo todos son de la misma orden. */
  origenContable(pagoId: string): Promise<OrigenContableDelPago>;
  anotarComprobante(id: string, comprobante: { numero: string; fecha: string }): Promise<void>;
  anular(id: string, anulacion: { fecha: string; motivo: string }): Promise<void>;
  /** Sin depender del alcance: ¿un pago vigente respalda ese movimiento de Bancos? */
  respaldaAlguno(movimientoId: string): Promise<boolean>;
}
