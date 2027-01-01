/**
 * El comprobante de control (§4.6): su leyenda y lo que dice son fijos y no se editan. No lleva factura, serie, DTE,
 * autorización ni certificación (fuera de la leyenda), ni IVA desglosado, ni el NIT del emisor, ni saldos (S-26).
 */
import type { Venta } from '../servicios/ventas.api';

export const LEYENDA_DE_CONTROL =
  'Documento de control interno. No es factura ni documento tributario. No genera crédito fiscal.';

export interface DatosDelComprobante {
  empresa: string;
  /** El título que eligió la forma de venta (lista cerrada). */
  titulo: string;
  venta: Venta;
  /** Es una reimpresión: no la primera impresión de la venta. */
  reimpresion: boolean;
}

/** Cómo se muestra el dinero y la fecha; lo pone la pantalla con el formato de la empresa. */
export interface FormatosDelComprobante {
  monto: (texto: string) => string;
  fechaHora: (texto: string) => string;
  fecha: (texto: string) => string;
  /** Sin los ceros de sobra: «90», no «90.0000». */
  cantidad: (texto: string) => string;
}

const sinCero = (texto: string): boolean => Number(texto) > 0;

function lineaDeDetalle(linea: Venta['lineas'][number], formato: FormatosDelComprobante): string {
  const unidad = linea.unidad ? ` ${linea.unidad}` : '';
  const importe = `${formato.cantidad(linea.cantidad)}${unidad} x ${formato.monto(linea.precioUnitario)} = ${formato.monto(linea.total)}`;
  const descuento = sinCero(linea.descuento) ? ` (descuento ${formato.monto(linea.descuento)})` : '';
  const porMonto = linea.porMonto ? ' (vendido por monto)' : '';
  return `${linea.descripcion}: ${importe}${porMonto}${descuento}`;
}

function lineaDePago(pago: Venta['pagos'][number], formato: FormatosDelComprobante): string {
  const recibido = pago.recibido ? `, recibido ${formato.monto(pago.recibido)}` : '';
  const vuelto = pago.vuelto && sinCero(pago.vuelto) ? `, vuelto ${formato.monto(pago.vuelto)}` : '';
  return `${pago.medio}: ${formato.monto(pago.monto)}${recibido}${vuelto}`;
}

/**
 * La fecha del comprobante es la de la venta. Anotada el mismo día, lleva la hora; si se anotó otro día, el registro va
 * aparte para que no se lea como la fecha de la venta.
 */
export function fechasDeLaVenta(
  { fecha, vendidaEn }: Pick<Venta, 'fecha' | 'vendidaEn'>,
  formato: Pick<FormatosDelComprobante, 'fecha' | 'fechaHora'>,
): { cuando: string; anotada: string | null } {
  const hora = formato.fechaHora(vendidaEn);
  if (formato.fecha(vendidaEn) === formato.fecha(fecha)) return { cuando: hora, anotada: null };
  return { cuando: formato.fecha(fecha), anotada: `Anotada el ${hora}` };
}

/** Quién vendió, por el nombre de la persona; ni el id interno ni el usuario se imprimen. */
export const atendio = (venta: Pick<Venta, 'vendidaPorNombre'>): string => `Atendió: ${venta.vendidaPorNombre}`;

/** Lo que hay que decir de una venta que no es la de contado entregada. */
export function marcasDeLaVenta({ condicion, entrega }: Pick<Venta, 'condicion' | 'entrega'>): string[] {
  const alFiado = { contado: null, credito: 'Venta al crédito', mixto: 'Venta mixta: una parte al crédito' }[condicion];
  return [alFiado, entrega === 'pendiente' ? 'Pedido: pendiente de entrega' : null].filter(
    (marca): marca is string => !!marca,
  );
}

/** El cliente a quien se le vendió; «de mostrador» no se dice. */
export const clienteDelComprobante = (venta: Pick<Venta, 'clienteId' | 'nombreDelCliente'>): string | null =>
  venta.clienteId ? `Cliente: ${venta.nombreDelCliente}` : null;

/** La empresa, el título con su número, cuándo y quién. */
function encabezadoDe({ empresa, titulo, venta }: DatosDelComprobante, formato: FormatosDelComprobante): string[] {
  const { cuando, anotada } = fechasDeLaVenta(venta, formato);
  const numero = `${titulo} No. ${venta.numeroImpreso ?? venta.numero}`;
  return [empresa, numero, `${cuando} · ${atendio(venta)}`, ...(anotada ? [anotada] : [])];
}

/** Las líneas de texto del comprobante, para compartirlas por WhatsApp o copiarlas. */
export function textoDelComprobante(datos: DatosDelComprobante, formato: FormatosDelComprobante): string[] {
  const { venta, reimpresion } = datos;
  const marcas = [
    reimpresion ? 'Reimpresión' : null,
    venta.estado === 'anulada' ? 'ANULADO' : null,
    clienteDelComprobante(venta),
    ...marcasDeLaVenta(venta),
  ];
  const descuento = sinCero(venta.descuento) ? [`Descuento: ${formato.monto(venta.descuento)}`] : [];
  return [
    ...encabezadoDe(datos, formato),
    ...marcas.filter((marca): marca is string => marca !== null),
    ...venta.lineas.filter((linea) => linea.lineaDeComboId === null).map((linea) => lineaDeDetalle(linea, formato)),
    ...descuento,
    `Total: ${formato.monto(venta.total)}`,
    // Todos, como se recibieron: la anulación solo agrega «ANULADO».
    ...venta.pagos.map((pago) => lineaDePago(pago, formato)),
    LEYENDA_DE_CONTROL,
  ];
}

const PALABRAS_PROHIBIDAS = ['factura', 'serie', 'dte', 'autorizacion', 'certificacion', 'iva', 'nit'];

const sinTildes = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Las palabras que un comprobante de control no puede decir, encontradas en `texto` (sin contar la leyenda fija). */
export function palabrasProhibidasEn(texto: string): string[] {
  const sinLeyenda = sinTildes(texto.replace(LEYENDA_DE_CONTROL, ''));
  return PALABRAS_PROHIBIDAS.filter((palabra) => new RegExp(`\\b${palabra}\\b`).test(sinLeyenda));
}
