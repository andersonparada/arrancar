import type { AnulacionLeida, CertificacionLeida } from '../../dominio/reportes-de-ventas/filas-de-facturas.js';
import type { Rango } from '../../dominio/reportes-de-cartera/rango.js';

export interface FiltroDeFacturas extends Rango {
  cajaId?: string | undefined;
  usuarioId?: string | undefined;
}

/** Las facturas del certificador; la seguridad de la base limita cada lectura a las cajas que ve quien pide. */
export interface ConsultasDeFacturasParaReportes {
  certificaciones(filtro: FiltroDeFacturas): Promise<CertificacionLeida[]>;
  anulaciones(filtro: FiltroDeFacturas): Promise<AnulacionLeida[]>;
}
