import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type ClasificacionDelIsr = 'sujeta_a_retencion' | 'pago_directo';
export type EstadoDeLaRetencionDeIsr = 'esperada' | 'informada' | 'con_constancia';

export interface FilaDelIsr {
  documentoId: string;
  fecha: string;
  tipoDte: string | null;
  serie: string | null;
  numero: string;
  nombre: string;
  /** Base sin IVA, con signo (la nota de crédito resta). */
  base: string;
  clasificacion: ClasificacionDelIsr;
  retencion: EstadoDeLaRetencionDeIsr | null;
}

export interface PagoDelIsr {
  id: string;
  pagadoEn: string;
  numeroDeFormulario: string | null;
}

export interface IsrMensual {
  /** `AAAA-MM`. */
  periodo: string;
  /** Falso si la empresa no está en el opcional simplificado ese mes: lo demás va vacío. */
  aplica: boolean;
  filas: FilaDelIsr[];
  rentasTotales: string;
  ventasExentasDeIva: string;
  rentasConRetencion: string;
  rentasDePagoDirecto: string;
  impuestoDelPagoDirecto: string;
  /** Décimo día hábil del mes siguiente (`AAAA-MM-DD`). */
  vencimiento: string;
  pagado: PagoDelIsr | null;
  avisos: string[];
}

export interface MarcaDePagado {
  pagadoEn?: string;
  numeroDeFormulario?: string;
}

const RUTA = '/libro-de-ventas/isr-mensual';

/** Los datos del ISR mensual del opcional simplificado y la marca de «mes pagado». */
export class ApiIsrMensual {
  constructor(private readonly http: ClienteHttp) {}

  obtener(periodo: string) {
    return this.http.obtener<IsrMensual>(`${RUTA}/${periodo}`);
  }

  marcarPagado(periodo: string, marca: MarcaDePagado) {
    return this.http.crear<PagoDelIsr>(`${RUTA}/${periodo}/pagado`, marca);
  }

  anularPago(periodo: string, motivo: string) {
    return this.http.crear<void>(`${RUTA}/${periodo}/pagado/anular`, { motivo });
  }
}

export const apiIsrMensual = new ApiIsrMensual(clienteHttp);
