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

export const detallesDeReceta = (receta: Receta): DetalleDeRegistro[] => [
  { etiqueta: 'Produce', valor: receta.articuloNombre },
  {
    etiqueta: 'Cómo',
    valor: SE_HACE[receta.seHace].corto,
    ...(receta.seHace === 'al_vender' ? { ayuda: 'Cuente la bodega seguido: los ingredientes salen al vender.' } : {}),
  },
];

export const vigenciaDe = ({ estado, vigenteDesde, numero }: Version): string =>
  estado === 'borrador' || !vigenteDesde
    ? `Versión ${numero}`
    : `Versión ${numero}, desde el ${formatearFecha(vigenteDesde)}`;

export const rendimientoDe = ({ rendimiento, unidadNombre }: Version): string =>
  `${formatearCantidad(sinCeros(rendimiento))} ${unidadNombre}`;

export function ingredienteDe({ articulos, veces }: RenglonVisto): string {
  const partes = articulos.map((a) => {
    const merma = diezDesdeMerma(a.mermaPorcentaje);
    const pierde = merma ? ` (de cada 10 se pierden ${merma})` : '';
    return `${formatearCantidad(sinCeros(a.cantidad))} ${a.unidadNombre} de ${a.articuloNombre}${pierde}`;
  });
  return partes.join(' o ') + (veces > 1 ? ` · ${veces} veces` : '');
}

export const costoDe = ({ costoEsperado }: Version): string | null =>
  costoEsperado
    ? `Costo esperado: ${formatearMonto(costoEsperado.total)} (${formatearMonto(costoEsperado.porUnidad)} cada uno)`
    : null;
