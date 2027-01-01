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
  vendidaPorNombre: `usuario-${venta.vendidaPor.slice(0, 4)}`,
});

const importes = (venta: VentaParaGuardar) => ({
  subtotal: venta.subtotal,
  descuento: venta.descuento,
  total: venta.total,
  motivoDeControl: venta.motivoDeControl,
  motivoDeControlTexto: venta.motivoDeControlTexto,
});

const SIN_ANULAR = {
  estado: 'vigente' as const,
  fechaDeAnulacion: null,
  motivoDeAnulacion: null,
  destinoDeLaMercaderia: null,
  causaDelDestino: null,
};

const anulacionDe = ({ fechaDeAnulacion, motivo, destinoDeLaMercaderia, causaDelDestino }: DatosDeAnulacion) => ({
  estado: 'anulada' as const,
  fechaDeAnulacion,
  motivoDeAnulacion: motivo,
  destinoDeLaMercaderia,
  causaDelDestino,
});

/** La venta guardada tal como la vería el usuario. */
export const aDto = (venta: VentaParaGuardar, anulada: DatosDeAnulacion | null): VentaDto => ({
  ...cabecera(venta),
  ...importes(venta),
  ...(anulada ? anulacionDe(anulada) : SIN_ANULAR),
  documentosDeInventario: [],
  lineas: venta.lineas.map((linea) => ({ ...linea, porMonto: !!linea.importePorMonto })),
  pagos: venta.pagos.map((pago) => ({
    ...pago,
    medio: 'Medio',
    vigente: !anulada,
    turno: null,
    devuelto: null,
    referenciaDeDevolucion: null,
    recibioLaDevolucion: null,
    chequeRechazado: false,
  })),
});
