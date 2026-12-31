import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Receta, RecetaEnLista, RenglonVisto, Version } from '../../servicios/recetas.api';
import { SE_HACE } from '../../textos';
import { sinCeros } from '../cantidades';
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
  `${formatearCantidad(sinCeros(rendimiento))} ${unidadNombre}`;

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
    return `${formatearCantidad(sinCeros(a.cantidad))} ${a.unidadNombre} de ${a.articuloNombre}${pierde}`;
  });
  return partes.join(' o ') + (veces > 1 ? ` · ${veces} veces` : '') + marcasDe(seEligeAlVender, sePuedeQuitar);
}

export const costoDe = ({ costoEsperado }: Version): string | null =>
  costoEsperado
    ? `Costo esperado: ${formatearMonto(costoEsperado.total)} (${formatearMonto(costoEsperado.porUnidad)} cada uno)`
    : null;
