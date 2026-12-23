import type { VentaDto } from '../aplicacion/dto/venta.dto.js';
import type { DatosDeAnulacion, VentaParaGuardar } from '../aplicacion/puertos/puertos-de-ventas.js';

const cabecera = (venta: VentaParaGuardar) => ({
  id: venta.id,
  cajaId: venta.cajaId,
  turnoId: venta.turnoId,
  formaId: venta.formaId,
  clase: 'control' as const,
  numero: venta.numero,
  anioDeNumero: venta.anioDeNumero,
  numeroImpreso: venta.numeroImpreso,
  vendidaEn: venta.vendidaEn.toISOString(),
  fecha: venta.fecha,
  entrega: 'entregada' as const,
  clienteId: venta.clienteId,
  nombreDelCliente: venta.nombreDelCliente,
  condicion: 'contado' as const,
  vendidaPor: venta.vendidaPor,
  vendidaPorUsuario: `usuario-${venta.vendidaPor.slice(0, 4)}`,
});

const importes = (venta: VentaParaGuardar) => ({
  subtotal: venta.subtotal,
  descuento: venta.descuento,
  total: venta.total,
  motivoDeControl: venta.motivoDeControl,
  motivoDeControlTexto: venta.motivoDeControlTexto,
});

/** La venta guardada tal como la vería el usuario. */
export const aDto = (venta: VentaParaGuardar, anulada: DatosDeAnulacion | null): VentaDto => ({
  ...cabecera(venta),
  ...importes(venta),
  estado: anulada ? 'anulada' : 'vigente',
  fechaDeAnulacion: anulada?.fechaDeAnulacion ?? null,
  motivoDeAnulacion: anulada?.motivo ?? null,
  lineas: venta.lineas.map((linea) => ({ ...linea })),
  pagos: venta.pagos.map((pago) => ({
    ...pago,
    medio: 'Medio',
    vigente: !anulada,
    turno: null,
    devuelto: null,
    referenciaDeDevolucion: null,
    recibioLaDevolucion: null,
  })),
});
