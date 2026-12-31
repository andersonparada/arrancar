/** Lo que se dice antes de cambiar de certificador o volver al portal. Sin Vue. */
import type { SituacionDelCambio } from '../servicios/conexiones.api';
import type { ModoDeCambio } from './edicion-de-conexion';

export const TITULOS_DEL_CAMBIO: Record<ModoDeCambio, string> = {
  cambiar_certificador: 'Cambiar de certificador',
  volver_al_portal: 'Volver al portal de la SAT',
};

type Destino = SituacionDelCambio['destinos'][number];

export const opcionesDeDestino = ({ destinos }: SituacionDelCambio) =>
  [...destinos]
    .sort((a, b) => a.nombre.localeCompare(b.nombre))
    .map(({ id, nombre }) => ({ valor: id, texto: nombre }));

export const destinoElegido = ({ destinos }: SituacionDelCambio, nuevaId: string | null): Destino | null =>
  destinos.find((uno) => uno.id === nuevaId) ?? null;

const cuantas = (total: number, una: string, varias: string) => `${total} ${total === 1 ? una : varias}`;

const activas = ({ formas }: SituacionDelCambio) => formas.filter((forma) => forma.activa).map((forma) => forma.nombre);

const loPendiente = (sinResolver: number) =>
  sinResolver > 0
    ? [
        `Todavía sin certificar: ${cuantas(sinResolver, 'factura, que termina', 'facturas, que terminan')} con la conexión actual.`,
      ]
    : [];

function alReemplazar(situacion: SituacionDelCambio, destino: Destino | null): string[] {
  if (!destino) return [];
  return [
    `Todas las formas de venta que certifican (${activas(situacion).join(', ')}) pasan a «${destino.nombre}».`,
    ...(destino.pasan > 0
      ? [`${cuantas(destino.pasan, 'factura sin enviar sale', 'facturas sin enviar salen')} por «${destino.nombre}».`]
      : []),
    ...loPendiente(situacion.sinResolver - destino.pasan),
  ];
}

const alVolver = (situacion: SituacionDelCambio): string[] => [
  `Se inactivan estas formas de venta: ${activas(situacion).join(', ')}. Desde hoy venda con «Venta con factura».`,
  ...loPendiente(situacion.sinResolver),
  'Si el certificador rechaza una factura ya enviada, se corrige en la ficha de su venta y sale por esta misma conexión.',
];

/** Lo que va a pasar, en frases; al final, lo que no conviene olvidar. */
export function consecuenciasDelCambio(
  modo: ModoDeCambio,
  situacion: SituacionDelCambio,
  { nuevaId, anterior }: { nuevaId: string | null; anterior: string },
): string[] {
  const propias =
    modo === 'volver_al_portal' ? alVolver(situacion) : alReemplazar(situacion, destinoElegido(situacion, nuevaId));
  if (propias.length === 0) return [];
  return [
    ...propias,
    `«${anterior}» queda solo para consultar, anular y emitir las notas de lo que ya certificó.`,
    'No cancele el contrato con ese certificador hasta que venza el plazo para anular sus facturas.',
  ];
}

const porLosPedidos = (pedidos: number): string | null =>
  pedidos > 0
    ? `Hay ${cuantas(pedidos, 'pedido con certificador sin entregar', 'pedidos con certificador sin entregar')}: entréguelos o anúlelos antes de volver al portal.`
    : null;

/** Por qué todavía no se puede confirmar; `null` si ya se puede. */
export function impedimentoDelCambio(
  modo: ModoDeCambio,
  situacion: SituacionDelCambio,
  nuevaId: string | null,
): string | null {
  if (modo === 'volver_al_portal') return porLosPedidos(situacion.pedidosSinEntregar);
  if (situacion.destinos.length === 0) return 'Primero cree, pruebe y active la conexión con el certificador nuevo.';
  const destino = destinoElegido(situacion, nuevaId);
  if (!destino) return 'Elija la conexión nueva.';
  return destino.noEmite.length
    ? `«${destino.nombre}» no emite ${destino.noEmite.join(', ')}: inactive esas formas de venta o elija otra.`
    : null;
}
