/** Lo que hay que saber para leer el rendimiento; los productos se nombran como se llaman en la empresa. */
import { agruparPor } from '../../../core/compartido/dominio/agrupar.js';
import type { Tolerancias } from '../aprovechamiento.js';
import { notaDeFabrica } from './juicio-de-rendimiento.js';
import { APROVECHADO, medidaDe, SE_PERDIO_TODO, type LoteRendido } from './rendimiento-de-lote.js';

/** Con más nombres la nota deja de leerse. */
const NOMBRES_EN_UNA_NOTA = 4;

const nombresDe = (lotes: readonly LoteRendido[], vale: (p: LoteRendido['productos'][number]) => boolean) =>
  [...new Set(lotes.flatMap((lote) => lote.productos.filter(vale).map((p) => p.nombre)))].sort((a, b) =>
    a.localeCompare(b, 'es'),
  );

function enumerar(nombres: readonly string[], union: 'y' | 'o'): string {
  const dichos = nombres.slice(0, NOMBRES_EN_UNA_NOTA).map((nombre) => `«${nombre}»`);
  if (nombres.length > NOMBRES_EN_UNA_NOTA) return `${dichos.join(', ')} ${union} otros`;
  const ultimo = dichos.pop()!;
  return dichos.length ? `${dichos.join(', ')} ${union} ${ultimo}` : ultimo;
}

function notasEnPeso(lotes: readonly LoteRendido[]): string[] {
  if (!lotes.length) return [];
  const deMenos = nombresDe(lotes, (producto) => producto.clase === 'subproducto');
  const tambien = deMenos.length ? `, también ${enumerar(deMenos, 'y')}` : '';
  return [
    'En «% aprovechado», la merma es lo que entró menos lo que salió.',
    `Cuenta todo lo que se pesó${tambien}. Para saber si salió más de lo principal, vea lo que salió de cada lote.`,
  ];
}

/** Lo que se mide por un producto principal no ve lo que dieron los demás. */
function notasDelPrincipal(lotes: readonly LoteRendido[]): string[] {
  const porPrincipal = agruparPor(lotes, (lote) => lote.principal?.nombre ?? '');
  return [...porPrincipal].flatMap(([principal, suyos]) => {
    const otros = nombresDe(suyos, (producto) => producto.nombre !== principal);
    if (!principal || !otros.length) return [];
    return [
      `Solo mide «${principal}»; si sacó más de ${enumerar(otros, 'o')}, es normal que rinda menos «${principal}».`,
    ];
  });
}

function notasPorUnidad(lotes: readonly LoteRendido[]): string[] {
  if (!lotes.length) return [];
  const general = 'En lo que se mide «por» unidad, usar menos es rendir más. No se suman unidades distintas.';
  return [general, ...notasDelPrincipal(lotes)];
}

/** De qué artículo falta la conversión, para quien quiera ver lo que rindieron esos lotes. */
function notasSinConversion(lotes: readonly LoteRendido[]): string[] {
  const faltan = lotes.flatMap(({ principal }) => (principal?.salio === null ? [principal] : []));
  const notas = faltan.map(
    ({ nombre, unidad }) =>
      `Hay lotes sin «Rindió» y fuera de su promedio: «${nombre}» ya no tiene la conversión de ${unidad}. ` +
      'Agréguela en la ficha del artículo.',
  );
  return [...new Set(notas)];
}

function notasDeMontos(verCostos: boolean, hayPendiente: boolean): string[] {
  if (!verCostos) return [];
  const pendiente = 'Hay cambios de costo por poner al día: aquí sale lo que hoy cuesta cada lote, sin ellos.';
  const venta = '«Venta esperada»: al precio del día del lote, con el que se repartió el costo.';
  return hayPendiente ? [venta, pendiente] : [venta];
}

export function notasDelRendimiento(
  { lotes, hayPendiente }: { lotes: readonly LoteRendido[]; hayPendiente: boolean },
  { verCostos, tolerancias }: { verCostos: boolean; tolerancias: Tolerancias },
): string[] {
  const deMedida = (vale: (medida: string) => boolean) => lotes.filter((lote) => vale(medidaDe(lote)));
  const fabrica = lotes.length ? notaDeFabrica(tolerancias) : null;
  return [
    'Salen los lotes de recetas que dan varios productos. Los anulados no cuentan.',
    ...(fabrica ? [fabrica] : []),
    ...notasEnPeso(deMedida((medida) => medida === APROVECHADO)),
    ...notasPorUnidad(deMedida((medida) => medida !== APROVECHADO && medida !== SE_PERDIO_TODO)),
    ...notasSinConversion(lotes),
    ...(deMedida((medida) => medida === SE_PERDIO_TODO).length
      ? ['Los lotes en que se perdió todo no entran en los promedios.']
      : []),
    ...notasDeMontos(verCostos, hayPendiente),
  ];
}
