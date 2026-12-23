/** «¿Volvió la mercadería?» al anular una venta que descargó (o debe descargar) del inventario. */
import type { DestinoDeLaMercaderia, Venta } from '../servicios/ventas.api';

export type CausaSinDevolucion = NonNullable<DestinoDeLaMercaderia['causa']>;

export type CausaConcreta = NonNullable<DestinoDeLaMercaderia['causaConcreta']>;

export interface RespuestaDeMercaderia {
  volvio: boolean | null;
  causa: CausaSinDevolucion | null;
  causaConcreta: CausaConcreta | null;
}

export const RESPUESTA_VACIA: RespuestaDeMercaderia = { volvio: null, causa: null, causaConcreta: null };

/** Las causas concretas entre las que elegir según la causa. */
export const CAUSAS_CONCRETAS: Record<CausaSinDevolucion, { valor: CausaConcreta; texto: string }[]> = {
  error_de_registro: [],
  merma: [
    { valor: 'sin_causa_exceptuada', texto: 'Otra causa o no se sabe' },
    { valor: 'perecedero_o_vencimiento', texto: 'Se venció o se echó a perder' },
    { valor: 'caso_fortuito', texto: 'Caso fortuito (incendio, inundación…)' },
    { valor: 'robo_o_hurto', texto: 'Robo o hurto' },
  ],
  salida_especial: [
    { valor: 'retiro_del_dueno', texto: 'Se lo llevó el dueño' },
    { valor: 'donacion', texto: 'Se regaló o fue cortesía' },
    { valor: 'muestra', texto: 'Fue muestra' },
  ],
};

/** Al elegir la causa: la merma trae su predeterminada; la salida especial no tiene. */
export const conCausa = (respuesta: RespuestaDeMercaderia, causa: CausaSinDevolucion): RespuestaDeMercaderia => ({
  ...respuesta,
  causa,
  causaConcreta: causa === 'merma' ? 'sin_causa_exceptuada' : null,
});

export const CAUSAS: { valor: CausaSinDevolucion; texto: string }[] = [
  { valor: 'error_de_registro', texto: 'Nunca salió: fue un error al registrar la venta' },
  { valor: 'merma', texto: 'Se perdió o se dañó (merma)' },
  { valor: 'salida_especial', texto: 'Se entregó sin cobrarse: retiro, regalo o muestra (salida especial)' },
];

const conEstado = (venta: Venta, estado: Venta['lineas'][number]['estadoDeDescarga']) =>
  venta.lineas.filter((linea) => linea.estadoDeDescarga === estado);

export const lineasPorDescargar = (venta: Venta) => conEstado(venta, 'pendiente');

/** Hay que preguntar si la venta tiene mercadería descargada o por descargar. */
export const llevaMercaderia = (venta: Venta): boolean =>
  conEstado(venta, 'hecha').length + conEstado(venta, 'pendiente').length > 0;

/** Lo que se manda; `null` si la venta no lleva mercadería o la respuesta está incompleta. */
export function mercaderiaPedida(venta: Venta, respuesta: RespuestaDeMercaderia): DestinoDeLaMercaderia | null {
  const { volvio, causa, causaConcreta } = respuesta;
  if (!llevaMercaderia(venta) || volvio === null) return null;
  if (volvio) return { volvio, causa: null, causaConcreta: null };
  if (!causa) return null;
  const opciones = CAUSAS_CONCRETAS[causa];
  if (opciones.length === 0) return { volvio, causa, causaConcreta: null };
  return opciones.some((opcion) => opcion.valor === causaConcreta) ? { volvio, causa, causaConcreta } : null;
}

function efectoEnElInventario({ volvio, causa }: DestinoDeLaMercaderia, salioAlgo: boolean): string {
  if (!salioAlgo) return 'Nada ha salido todavía del inventario: la respuesta solo queda anotada.';
  if (volvio) return 'La mercadería vuelve a la existencia (con el mes ya cerrado, como devolución con fecha de hoy).';
  if (causa === 'error_de_registro') return 'La salida se quita del inventario: la mercadería nunca salió.';
  return 'La causa queda anotada. La venta anulada todavía figurará en Inventarios como salida por venta: mientras se clasifica, no registre otra salida (se descontaría dos veces).';
}

/** Qué va a pasar con el inventario según lo respondido; `null` si todavía no se sabe. */
export function resumenDeMercaderia(venta: Venta, respuesta: RespuestaDeMercaderia): string | null {
  const destino = mercaderiaPedida(venta, respuesta);
  if (!destino) return null;
  const pendiente = lineasPorDescargar(venta).length > 0 ? ' Lo que estaba por descargar ya no se descargará.' : '';
  return `${efectoEnElInventario(destino, conEstado(venta, 'hecha').length > 0)}${pendiente}`;
}
