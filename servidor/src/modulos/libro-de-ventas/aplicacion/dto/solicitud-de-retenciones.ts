import type { EleccionDeMes } from '../../dominio/retenciones/plan-de-la-constancia.js';
import type { ImpuestoRetenido, ReglaDeRetencion } from '../../dominio/retenciones/reglas-de-retencion.js';

/** Una retención que el cliente practicó y la empresa informa: sobre un documento o, desde la cartera, sobre un saldo inicial. */
export interface SolicitudDeRetencionInformada {
  /** El documento vigente de la venta; sin él (saldo inicial) hacen falta `clienteId`, `referenciaDeSaldoInicial` y `fecha`. */
  documentoId?: string | null;
  clienteId?: string | null;
  referenciaDeSaldoInicial?: string | null;
  /** La fecha del documento de saldo inicial (`AAAA-MM-DD`). */
  fecha?: string | null;
  regla: ReglaDeRetencion;
  /** Dinero como texto con hasta dos decimales. */
  base: string;
  monto: string;
  /** Porcentaje como texto (`15` o `15.00`); opcional. */
  porcentaje?: string | null;
  motivo?: string | null;
}

export interface SolicitudDeAjusteDeRetencion {
  retencionId: string;
  monto: string;
  motivo: string;
}

export interface SolicitudDeBajaDeRetencion {
  retencionId: string;
  motivo: string;
}

export interface SolicitudDeCambioDePeriodo {
  retencionId: string;
  /** Cualquier fecha del mes al que se pasa. */
  periodo: string;
  motivo: string;
}

export interface SolicitudDeConstancia {
  clienteId: string;
  impuesto: ImpuestoRetenido;
  numero: string;
  fecha: string;
  total: string;
  retencionIds: string[];
  /** En qué mes restarla; nulo: el de la regla de la empresa. */
  mesElegido?: EleccionDeMes | null | undefined;
  /** El mes escrito, solo con `otro` (o sin `mesElegido`, que se toma como `otro`). */
  periodoDeAplicacion?: string | null;
  motivoDelPeriodo?: string | null;
}

export interface SolicitudDeAnulacionDeConstancia {
  constanciaId: string;
  motivo: string;
}

export interface SolicitudDeArchivoDeConstancia {
  constanciaId: string;
  contenido: Buffer;
  /** Como lo llamó quien lo subió; solo para mostrar. */
  nombre: string | null;
}
