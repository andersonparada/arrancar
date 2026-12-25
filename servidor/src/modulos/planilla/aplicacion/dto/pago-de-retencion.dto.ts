import type { AvisoDePago } from '../../dominio/pagos/avisos-de-pago.js';
import type {
  CoincidenciaAlPagar,
  EstadoDePagoDeRetencion,
  FormaDePagoDeRetencion,
  SeparacionDelPago,
} from '../../dominio/embargos/datos-de-pago-de-retencion.js';
import type { EntregaDelPago } from '../puertos/puertos-de-pagos-de-retenciones.js';
import type { SenalesDelPago } from '../puertos/puertos-de-senales-del-pago.js';

/**
 * Un pago a un tercero de lo retenido. El dinero va como texto y es nulo sin `planilla.montos.ver`; el total, también si
 * el pago está incompleto.
 */
export interface PagoDeRetencionDto {
  id: string;
  numero: number;
  anio: number;
  deEmbargo: boolean;
  estado: EstadoDePagoDeRetencion;
  fecha: string;
  forma: FormaDePagoDeRetencion;
  movimientoId: string | null;
  medioReal: string | null;
  pagador: string | null;
  referenciaDelMedio: string | null;
  monto: string | null;
  /** Tiene líneas de localidades o grupos que quien consulta no ve: no se anula ni se le anota comprobante. */
  incompleto: boolean;
  beneficiario: { id: string; nombre: string | null };
  entrega: EntregaDelPago;
  receptor: string;
  /** Enmascarada. */
  cuentaDeEntrega: string | null;
  separacion: SeparacionDelPago;
  motivoDeSeparacion: string | null;
  coincidencias: CoincidenciaAlPagar[];
  comprobanteNumero: string | null;
  comprobanteFecha: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  /** Una línea sale dos veces si se pagó su parte sin disputa y la liberada. */
  lineas: { lineaId: string; monto: string | null; liberada: boolean }[];
  avisos: AvisoDePago[];
  /** Solo en la ficha de un pago de embargo, para quien ve embargos; en lo demás, nulo. */
  senales: SenalesDelPago | null;
}
