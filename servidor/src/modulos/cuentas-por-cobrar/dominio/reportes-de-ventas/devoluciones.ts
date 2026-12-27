import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DevolucionLeida } from './filas-leidas.js';
import { dinero, fecha, texto, type SeccionDeReporte } from './reporte.js';

const COLUMNAS = [
  fecha('fecha', 'Fecha'),
  texto('numero', 'Devolución'),
  texto('venta', 'Venta'),
  texto('caja', 'Caja'),
  texto('cliente', 'Cliente'),
  texto('motivo', 'Motivo'),
  fecha('anulada', 'Anulada'),
  dinero('deuda', 'Bajó la deuda'),
  dinero('entregado', 'Entregado'),
  dinero('favor', 'A favor'),
  dinero('total', 'Total'),
];

const fila = (d: DevolucionLeida) => ({
  fecha: d.fecha,
  numero: d.numero,
  venta: d.venta.numero,
  caja: d.venta.caja,
  cliente: d.venta.cliente,
  motivo: d.motivo,
  anulada: d.fechaDeAnulacion,
  deuda: deCentavos(d.aLaDeudaCentavos),
  entregado: deCentavos(d.entregadoCentavos),
  favor: deCentavos(d.aFavorCentavos),
  total: deCentavos(d.totalCentavos),
});

/** La mercadería devuelta en el período; sin permiso de ver las de control, no se listan. */
export const seccionDeDevoluciones = (
  devoluciones: readonly DevolucionLeida[],
  verControl: boolean,
): SeccionDeReporte => ({
  clave: 'devoluciones',
  titulo: 'Devoluciones de mercadería',
  columnas: COLUMNAS,
  filas: devoluciones.filter(({ venta }) => verControl || venta.clase !== 'control').map(fila),
});
