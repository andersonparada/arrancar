import type { Solicitud } from '../../dominio/solicitud/solicitud.js';
import type { solicitudes } from './solicitudes.tablas.js';

export function aSolicitud(fila: typeof solicitudes.$inferSelect): Solicitud {
  const { empresaId: _e, cuentaId: _c, creadoEn: _cr, actualizadoEn: _a, ...resto } = fila;
  const { creadoPor: _cp, actualizadoPor: _ap, tomaId: _t, tomadaHasta: _th, ...datos } = resto;
  return datos as unknown as Solicitud;
}
