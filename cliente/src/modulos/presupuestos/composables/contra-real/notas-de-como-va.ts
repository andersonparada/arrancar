import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { aCentavos, sumar } from '../presupuestos/montos';
import type {
  ContraReal,
  FilaDelReporte,
  MontoDeUnAnio,
  RealSinRubro,
  SeccionDelReporte,
} from '../../servicios/contra-real.api';
import type { MedidaDeRubro } from '../../servicios/rubros.api';
import type { Palabras } from './textos-de-como-va';

const hay = (monto: string) => aCentavos(monto) !== 0;

type DeUnAnio = Pick<RealSinRubro, 'ajustes' | 'traidoAlIniciar'>;

/** Un monto de un año; sin cifra a la que entrar (`comparado` en falso) solo se dice cuánto es. */
function delAnio(hecho: string, que: string, comparado: boolean) {
  return ({ anio, monto, sumaEnElTotal }: MontoDeUnAnio): string => {
    const cifra = `${que} ${anio}: ${formatearMonto(monto)}.`;
    if (!comparado) return `${hecho} ${cifra}`;
    if (sumaEnElTotal) return `Incluye ${hecho.toLowerCase()} ${cifra}`;
    return `${hecho} ${cifra} Es del año entero y aquí no se cuenta.`;
  };
}

/** Los ajustes del cierre y lo traído al iniciar, de cualquier fila: los mismos montos que lista el Excel. */
export const notasDeAnios = ({ ajustes, traidoAlIniciar }: DeUnAnio, hecho: string, comparado = true): string[] => [
  ...ajustes.map(delAnio(hecho, 'en ajustes de cierre', comparado)),
  ...traidoAlIniciar.map(delAnio(hecho, 'traído al iniciar', comparado)),
];

const siHay = (monto: string, nota: (cifra: string) => string): string[] =>
  hay(monto) ? [nota(formatearMonto(monto))] : [];

const yaRestado = (monto: string) => siHay(monto, (q) => `Ya se restaron ${q} en facturas sin contabilizar.`);

const sinRestar = (monto: string) =>
  siHay(monto, (q) => `Hay ${q} en facturas sin contabilizar que no se han restado.`);

/** Lo pedido que no ha llegado; `queda` de una cifra comparada ya lo descuenta. */
export const notaDePedido = (pedido: string | undefined, comparado = true): string[] =>
  siHay(pedido ?? '0', (q) =>
    comparado ? `Además hay ${q} pedidos que no han llegado: ya se restaron.` : `Hay ${q} pedidos que no han llegado.`,
  );

/** En un solo mes no se sabe cuánto de lo no contabilizado es suyo: se avisa para que no se dé por disponible. */
export const notasDelMes = (filas: readonly { facturadoSinContabilizar: string }[]): string[] =>
  hay(sumar(filas.map((f) => f.facturadoSinContabilizar)))
    ? ['Hay facturas sin contabilizar que aquí no se restan: véalas en «Todo el presupuesto».']
    : [];

export function notasDeFila(fila: FilaDelReporte, { hecho }: Palabras): string[] {
  const comparado = fila.real !== null;
  const aprobado =
    aCentavos(fila.original) !== aCentavos(fila.vigente)
      ? [`Al aprobar eran ${formatearMonto(fila.original)}; con los cambios, ${formatearMonto(fila.vigente)}.`]
      : [];
  return [
    ...aprobado,
    ...(comparado ? yaRestado : sinRestar)(fila.facturadoSinContabilizar),
    ...notaDePedido(fila.pedido, comparado),
    ...notasDeAnios(fila, hecho, comparado),
  ];
}

/** Lo sin rubro: lo pendiente no está en su cifra, pero sí resta del total de la sección. */
export const notasDeSinRubro = (fila: RealSinRubro, { hecho }: Palabras): string[] => [
  ...siHay(
    fila.facturadoSinContabilizar,
    (q) => `Además hay ${q} en facturas sin contabilizar: no están en esa cifra, pero ya se restaron en el total.`,
  ),
  ...notaDePedido(fila.pedido),
  ...notasDeAnios(fila, hecho),
];

const notaDeAnteriores = (mide: MedidaDeRubro, anteriores: ContraReal['notasDeComprasAnteriores']) => {
  const monto = mide === 'gasto' || mide === 'compra' || mide === 'inversion' ? anteriores[mide] : '0';
  return hay(monto)
    ? [`Notas de crédito de compras anteriores: ${formatearMonto(monto)}. No liberan presupuesto.`]
    : [];
};

/** Lo que hay que saber del total de una sección. */
export function notasDeSeccion(
  { mide, rubros, sinRubro }: SeccionDelReporte,
  anteriores: ContraReal['notasDeComprasAnteriores'],
): string[] {
  const comparables = rubros.filter((f) => f.motivoSinComparar === null);
  const conPendiente = [...comparables, ...(sinRubro ? [sinRubro] : [])];
  const pendiente = sumar(conPendiente.map((f) => f.facturadoSinContabilizar));
  const noComparados = rubros.filter((f) => f.motivoSinComparar !== null);
  const aparte = sumar(noComparados.map((f) => f.vigente));
  const pendienteAparte = sumar(noComparados.map((f) => f.facturadoSinContabilizar));
  const suelto = sinRubro?.real ?? '0';
  return [
    ...(hay(suelto) ? [`Incluye ${formatearMonto(suelto)} sin rubro.`] : []),
    ...yaRestado(pendiente),
    ...notaDePedido(sumar(conPendiente.map((f) => f.pedido ?? '0'))),
    ...siHay(
      pendienteAparte,
      (q) => `En rubros que no se comparan hay ${q} en facturas sin contabilizar: no se han restado.`,
    ),
    ...(hay(aparte) ? [`Aparte hay ${formatearMonto(aparte)} presupuestados que no se comparan.`] : []),
    ...notaDeAnteriores(mide, anteriores),
  ];
}
