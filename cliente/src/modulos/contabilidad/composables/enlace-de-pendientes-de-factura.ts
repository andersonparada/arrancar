import type { ClaveDePeriodo } from '../servicios/periodos.api';

/** Los avisos del cierre que mandan a revisar el reporte; con Ventas y cobros apagado no lo nombran. */
const CON_REPORTE = new Set(['ventas_sin_factura_al_cierre', 'iva_sin_factura_no_coincide']);

const PERMISOS = ['ver', 'ver-control'].map((accion) => `cuentas-por-cobrar.reportes-de-ventas.${accion}`);

export interface QuienRevisa {
  puede(permiso: string): boolean;
  moduloActivo(clave: string): boolean;
}

/** El enlace al reporte a fin del mes revisado; nulo si el aviso no es de esos o no lo puede abrir. */
export function enlaceDePendientesDeFactura(codigo: string, { ejercicio, mes }: ClaveDePeriodo, quien: QuienRevisa) {
  if (!CON_REPORTE.has(codigo) || !quien.moduloActivo('cuentas-por-cobrar')) return null;
  if (!PERMISOS.every((permiso) => quien.puede(permiso))) return null;
  const ultimoDia = new Date(Date.UTC(ejercicio, mes, 0)).toISOString().slice(0, 10);
  return {
    name: 'cuentas-por-cobrar.reportes-de-ventas.ventas-pendientes-de-factura',
    query: { hasta: ultimoDia },
  };
}
