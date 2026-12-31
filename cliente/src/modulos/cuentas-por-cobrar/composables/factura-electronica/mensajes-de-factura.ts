/** Qué se le dice al cajero y en la ficha según en qué va la factura. Sin Vue. */
import type { EstadoDeFacturaElectronica, FacturaElectronica } from '../../servicios/factura-electronica.api';

export type TonoDeFactura = 'campo' | 'trigo' | 'tierra' | 'rojo';

export interface MensajeDeFactura {
  titulo: string;
  detalle: string | null;
  /** La frase para el cliente; nula cuando no hay nada que explicarle. */
  paraElCliente: string | null;
  tono: TonoDeFactura;
}

export const INSIGNIAS_DE_FACTURA: Record<EstadoDeFacturaElectronica, { texto: string; tono: TonoDeFactura }> = {
  pedido: { texto: 'Se pide al entregar', tono: 'tierra' },
  certificando: { texto: 'Certificando', tono: 'trigo' },
  requiere_atencion: { texto: 'Requiere revisión', tono: 'trigo' },
  rechazada: { texto: 'Rechazada', tono: 'rojo' },
  rechazada_por_la_sat: { texto: 'La SAT la rechazó', tono: 'rojo' },
  certificada: { texto: 'Factura lista', tono: 'campo' },
  sin_factura: { texto: 'Sin factura', tono: 'tierra' },
  sin_factura_valida: { texto: 'Sin factura válida', tono: 'rojo' },
};

export const SIN_FACTURA_TODAVIA =
  'La venta quedó guardada, pero el cliente aún no tiene factura. Si se la lleva ahora, entréguesela en cuanto salga.';
const EN_TRAMITE = 'Dígale al cliente: «Su factura está en trámite; se la entregamos en cuanto salga».';

export const numeroDeLaFactura = ({ documento }: FacturaElectronica): string | null =>
  documento ? `Serie ${documento.serie}, número ${documento.numero}` : null;

const conExplicacion = (explicacion: string | null) =>
  explicacion ? `${explicacion} ${SIN_FACTURA_TODAVIA}` : SIN_FACTURA_TODAVIA;

/** La rechazada no sale sola: no se promete entregarla. */
const sinSalirSola = (explicacion: string | null) =>
  `${explicacion ? `${explicacion} ` : ''}La venta quedó guardada, pero el cliente aún no tiene factura. No sale sola: hay que corregirla.`;

const CERTIFICANDO: MensajeDeFactura = {
  titulo: 'Certificando la factura…',
  detalle: null,
  paraElCliente: null,
  tono: 'tierra',
};

const MENSAJES: Record<EstadoDeFacturaElectronica, (factura: FacturaElectronica) => MensajeDeFactura> = {
  certificada: (factura) => ({
    titulo: 'Factura lista',
    detalle: numeroDeLaFactura(factura),
    paraElCliente: null,
    tono: 'campo',
  }),
  certificando: () => CERTIFICANDO,
  requiere_atencion: ({ explicacion }) => ({
    titulo: 'La factura necesita revisión',
    detalle: conExplicacion(explicacion),
    paraElCliente: EN_TRAMITE,
    tono: 'trigo',
  }),
  rechazada: ({ explicacion }) => ({
    titulo: 'El certificador no aceptó la factura',
    detalle: sinSalirSola(explicacion),
    paraElCliente:
      'Pídale que revise su NIT y su nombre; quien puede corregir la factura lo hace en la ficha de la venta.',
    tono: 'rojo',
  }),
  rechazada_por_la_sat: ({ explicacion }) => ({
    titulo: 'La SAT rechazó la factura',
    detalle: conExplicacion(explicacion),
    paraElCliente: EN_TRAMITE,
    tono: 'rojo',
  }),
  pedido: () => ({
    titulo: 'Pedido guardado',
    detalle: 'Su factura se pide al entregarlo.',
    paraElCliente: null,
    tono: 'tierra',
  }),
  sin_factura_valida: () => ({
    titulo: 'La venta quedó sin factura válida',
    detalle: 'Se cerró con motivo después de que la SAT rechazara su factura.',
    paraElCliente: null,
    tono: 'rojo',
  }),
  sin_factura: () => ({
    titulo: 'La venta se anuló sin factura',
    detalle: null,
    paraElCliente: null,
    tono: 'tierra',
  }),
};

/**
 * Lo que se muestra tras vender. `agotado`: ya se preguntó el tiempo que se espera en el mostrador; `null` en la factura
 * es que no se pudo consultar.
 */
export function mensajeDelMostrador(factura: FacturaElectronica | null, agotado: boolean): MensajeDeFactura {
  if (factura && !(agotado && factura.estado === 'certificando')) return MENSAJES[factura.estado](factura);
  if (!factura && !agotado) return CERTIFICANDO;
  return {
    titulo: factura ? 'La factura todavía no sale' : 'No se pudo consultar la factura',
    detalle: SIN_FACTURA_TODAVIA,
    paraElCliente: EN_TRAMITE,
    tono: 'trigo',
  };
}

export const sigueEsperando = (factura: FacturaElectronica | null): boolean =>
  !factura || factura.estado === 'certificando';

const SIN_SALIR: readonly EstadoDeFacturaElectronica[] = [
  'certificando',
  'requiere_atencion',
  'rechazada',
  'rechazada_por_la_sat',
];

interface VentaParaConstancia {
  estado: 'vigente' | 'anulada';
  pagos: readonly { vigente: boolean; chequeRechazado?: boolean }[];
}

/** La constancia de pago solo existe si la empresa la ofrece, el cliente pagó algo y la factura aún no ha salido. */
export function ofreceConstancia(
  venta: VentaParaConstancia,
  factura: FacturaElectronica | null,
  ajuste: string,
): boolean {
  const pago = venta.pagos.some((uno) => uno.vigente && !uno.chequeRechazado);
  const sinSalir = !factura || SIN_SALIR.includes(factura.estado);
  return ajuste === 'ofrecer' && venta.estado === 'vigente' && pago && sinSalir;
}
