/** Anular una venta que certificó el certificador: se pide, se espera a la SAT y, si algo quedó, se termina. Sin Vue. */
import type { FacturaElectronica } from '../../servicios/factura-electronica.api';
import { INSIGNIAS_DE_FACTURA, numeroDeLaFactura, type TonoDeFactura } from './mensajes-de-factura';

/** `directa`: se anula en el acto (control, factura transcrita o sin certificar). */
export type ModoDeAnulacion = 'directa' | 'pedir' | 'terminar';

interface VentaPorAnular {
  estado: 'vigente' | 'anulada';
  facturaElectronica?: FacturaElectronica;
}

export function modoDeAnulacion({ facturaElectronica }: VentaPorAnular): ModoDeAnulacion {
  if (facturaElectronica?.estado !== 'certificada') return 'directa';
  return facturaElectronica.anulacion?.estado === 'por_completar' ? 'terminar' : 'pedir';
}

export const TEXTOS_DE_ANULACION: Record<ModoDeAnulacion, { titulo: string; boton: string; cerrar: string }> = {
  directa: { titulo: 'Anular la venta', boton: 'Anular la venta', cerrar: 'No anular' },
  pedir: { titulo: 'Anular la factura y la venta', boton: 'Pedir la anulación', cerrar: 'No anular' },
  terminar: { titulo: 'Terminar la anulación', boton: 'Terminar la anulación', cerrar: 'Ahora no' },
};

/** La factura como se ofrece en la ficha: con mercadería devuelta se anulan primero las devoluciones. */
export const facturaSegunLoDevuelto = (factura: FacturaElectronica, devuelto?: string): FacturaElectronica =>
  Number(devuelto ?? 0) > 0 ? { ...factura, acciones: { ...factura.acciones, anular: false } } : factura;

/** Al terminar, el motivo que queda es el de la anulación pedida; el servidor igual exige uno. */
export const MOTIVO_AL_TERMINAR = 'Terminar la anulación pedida';

/** Lo que va a pasar, antes de pedir o de terminar. */
export function resumenDeLaAnulacion(factura: FacturaElectronica, modo: 'pedir' | 'terminar'): string[] {
  if (modo === 'terminar') {
    return [
      'La factura ya está anulada en la SAT y en el libro; lo cobrado quedó a favor del cliente.',
      'Falta anular los recibos y registrar el dinero y la mercadería.',
    ];
  }
  const numero = numeroDeLaFactura(factura);
  return [
    `Se pedirá al certificador anular la factura${numero ? ` (${numero.replace(/^Serie/, 'serie')})` : ''}.`,
    'Nada cambia todavía: la venta, su deuda, su dinero y su mercadería se anulan cuando la SAT confirme.',
    'Si la SAT no la acepta, todo sigue igual.',
  ];
}

export function insigniaDeLaFicha({
  estado,
  facturaElectronica,
}: VentaPorAnular & { facturaElectronica: FacturaElectronica }): { texto: string; tono: TonoDeFactura } {
  const tramite = facturaElectronica.anulacion?.estado;
  if (facturaElectronica.estado !== 'certificada') return INSIGNIAS_DE_FACTURA[facturaElectronica.estado];
  if (estado === 'anulada') return { texto: 'Factura anulada', tono: 'rojo' };
  if (tramite === 'por_completar') return { texto: 'Anulada en la SAT', tono: 'rojo' };
  if (seEsperaALaSat(facturaElectronica)) return insigniaEnEspera(facturaElectronica);
  return INSIGNIAS_DE_FACTURA.certificada;
}

function insigniaEnEspera({ anulacion }: FacturaElectronica): { texto: string; tono: TonoDeFactura } {
  const atasco = anulacion?.atasco;
  if (!atasco) return { texto: 'Anulación pedida', tono: 'trigo' };
  return { texto: atasco.anuladaEnLaSat ? 'Anulada en la SAT' : 'Anulación detenida', tono: 'rojo' };
}

export const seEsperaALaSat = ({ anulacion }: FacturaElectronica): boolean =>
  anulacion?.estado === 'en_tramite' || anulacion?.estado === 'esperando_confirmacion';

const terminada = (texto: string | null) => (texto ? ` ${texto.replace(/\.?$/, '.')}` : '');

/** En qué va la anulación pedida; nulo si no hay nada que decir. */
export function estadoDeLaAnulacion({ estado, facturaElectronica }: VentaPorAnular): string | null {
  const anulacion = facturaElectronica?.anulacion;
  if (!anulacion || estado === 'anulada') return null;
  if (anulacion.estado === 'por_completar') {
    return `La factura ya está anulada en la SAT, pero falta terminar la venta.${terminada(anulacion.porQueFalta)}`;
  }
  if (anulacion.estado === 'rechazado') {
    return `La anulación que se pidió no se hizo: la venta sigue vigente y su IVA se debe.${terminada(anulacion.porQueFalta)}`;
  }
  return anulacion.estado === 'hecho' ? null : enEspera(anulacion.atasco);
}

const enEspera = (atasco: { explicacion: string } | undefined) =>
  atasco?.explicacion ?? 'La anulación se pidió al certificador. Nada cambia hasta que la SAT confirme.';

/** Lo que se dice al responder el servidor. */
export function mensajeDeAnulacion(venta: VentaPorAnular, autoaprobada: boolean): string {
  const firma = autoaprobada ? ' Quedó autoaprobada por usted.' : '';
  const pedida = venta.estado === 'vigente' && !!venta.facturaElectronica && seEsperaALaSat(venta.facturaElectronica);
  return `${pedida ? 'Anulación pedida al certificador.' : 'Venta anulada.'}${firma}`;
}
