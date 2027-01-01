import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Receta, RecetaEnLista, RenglonVisto, Version } from '../../servicios/recetas.api';
import { SE_HACE } from '../../textos';
import { sinCeros } from '../cantidades';
import { enFrase, unidadEnPlural, unidadEnSingular, unidadSegun } from '@/modulos/core/utilidades/unidades';
import { diezDesdeMerma } from './merma';

const estadoDe = ({ versionVigente, tieneBorrador }: RecetaEnLista): string => {
  if (versionVigente === null) return 'Sin publicar';
  return tieneBorrador ? 'En uso, con cambios sin publicar' : 'En uso';
};

export const detallesEnLista = (receta: RecetaEnLista): DetalleDeRegistro[] => [
  { etiqueta: 'Produce', valor: receta.articuloNombre },
  { etiqueta: 'Cómo', valor: SE_HACE[receta.seHace].corto },
  { etiqueta: 'Estado', valor: estadoDe(receta) },
];

/** La ayuda de lo que se hace al vender solo sirve si hay dónde venderlo. */
export const detallesDeReceta = (receta: Receta, seVende = true): DetalleDeRegistro[] => [
  { etiqueta: 'Produce', valor: receta.articuloNombre },
  {
    etiqueta: 'Cómo',
    valor: SE_HACE[receta.seHace].corto,
    ...(seVende && receta.seHace === 'al_vender'
      ? { ayuda: 'Cuente la bodega seguido: los ingredientes salen al vender.' }
      : {}),
  },
];

export const vigenciaDe = ({ estado, vigenteDesde, numero }: Version): string =>
  estado === 'borrador' || !vigenteDesde
    ? `Versión ${numero}`
    : `Versión ${numero}, desde el ${formatearFecha(vigenteDesde)}`;

export const rendimientoDe = ({ rendimiento, unidadNombre }: Version): string =>
  `${formatearCantidad(sinCeros(rendimiento))} ${unidadSegun(rendimiento, unidadNombre)}`;

export function marcasDe(seElige: boolean, sePuedeQuitar: boolean): string {
  return (seElige ? ' · se elige al vender' : '') + (sePuedeQuitar ? ' · se puede quitar' : '');
}

interface Extras {
  manoDeObra?: string | undefined;
  gastosIndirectos?: string | undefined;
  diasDeVida?: number | string | null;
}

/** Sueldos, gas y cuánto dura, en una línea; nulo si no hay nada que decir. */
export function extrasDe({ manoDeObra, gastosIndirectos, diasDeVida }: Extras): string | null {
  const partes = [
    Number(manoDeObra || 0) ? `Sueldos: ${formatearMonto(manoDeObra!)}` : null,
    Number(gastosIndirectos || 0) ? `Gas y otros: ${formatearMonto(gastosIndirectos!)}` : null,
    diasDeVida ? `Dura ${diasDeVida} días` : null,
  ].filter(Boolean);
  return partes.length ? partes.join(' · ') : null;
}

export function ingredienteDe({ articulos, veces, seEligeAlVender, sePuedeQuitar }: RenglonVisto): string {
  const partes = articulos.map((a) => {
    const merma = diezDesdeMerma(a.mermaPorcentaje);
    const pierde = merma ? ` (de cada 10 se pierden ${merma})` : '';
    return `${formatearCantidad(sinCeros(a.cantidad))} ${unidadSegun(a.cantidad, a.unidadNombre)} de ${a.articuloNombre}${pierde}`;
  });
  return partes.join(' o ') + (veces > 1 ? ` · ${veces} veces` : '') + marcasDe(seEligeAlVender, sePuedeQuitar);
}

export function costoDe({ costoEsperado, productos }: Version): string | null {
  if (!costoEsperado) return null;
  // Con varios productos no hay «cada uno»: el costo se reparte al anotar el lote.
  const cadaUno = productos?.length ? '' : ` (${formatearMonto(costoEsperado.porUnidad)} cada uno)`;
  return `Costo esperado: ${formatearMonto(costoEsperado.total)}${cadaUno}`;
}

/** Los productos de una versión, primero los principales, y lo que lleva además de la materia prima. */
export function varioDeVersion({ renglones, productos = [], rendimientoNormal, sePesaTodo }: Version) {
  const materia = renglones.find((r) => r.esBase);
  return {
    materia: materia ? ingredienteDe(materia) : '',
    demas: renglones.filter((r) => !r.esBase).map((r) => ({ id: r.id, texto: ingredienteDe(r) })),
    productos: productos.map((p) => ({
      id: p.articuloId,
      nombre: p.articuloNombre,
      texto: textoDeProducto(p),
    })),
    normal: textoDeLoNormal({ renglones, productos, rendimientoNormal, sePesaTodo }),
  };
}

type ConLoNormal = Pick<Version, 'renglones' | 'rendimientoNormal' | 'sePesaTodo'> & {
  productos: NonNullable<Version['productos']>;
};

/** Lo normal con su «%» o en «litros de leche por cada libra de queso»; nulo si no se anotó. */
function textoDeLoNormal({ renglones, productos, rendimientoNormal, sePesaTodo }: ConLoNormal): string | null {
  if (!rendimientoNormal) return null;
  const cuanto = formatearCantidad(sinCeros(rendimientoNormal));
  if (sePesaTodo) return `Normalmente se aprovecha el ${cuanto} %`;
  const materia = renglones.find((r) => r.esBase)?.articulos[0];
  const primero = productos.find((p) => p.clase === 'principal');
  if (!materia || !primero) return null;
  const usada = `${cuanto} ${unidadSegun(rendimientoNormal, materia.unidadNombre)} de ${enFrase(materia.articuloNombre)}`;
  return `Normalmente usa ${usada} por cada ${unidadEnSingular(primero.unidadNombre)} de ${enFrase(primero.articuloNombre)}`;
}

function textoDeProducto(p: NonNullable<Version['productos']>[number]): string {
  return [
    `en ${unidadEnPlural(p.unidadNombre)}`,
    p.clase === 'subproducto' ? 'de poco valor' : null,
    p.precioDeReferencia ? `a ${formatearMonto(p.precioDeReferencia)}` : null,
    p.diasDeVida ? `dura ${p.diasDeVida} días` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
