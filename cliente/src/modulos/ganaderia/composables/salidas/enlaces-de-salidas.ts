import type { RouteLocationRaw } from 'vue-router';
import type { ModuloDeDocumentoDeVenta } from '../../servicios/ventas.api';
import type { Baja } from '../../servicios/bajas.api';
import type { AnimalDeCompra } from '../../servicios/compras.api';
import { nombreDeCategoria } from '../animales/textos-de-animales';

/** Un registro de una lista corta con su enlace (los animales de una compra, las bajas de una venta). */
export interface ElementoConEnlace {
  clave: string;
  texto: string;
  detalle: string;
  destino: RouteLocationRaw | null;
}

/** Los animales que entraron por una compra; cada uno lleva a su ficha si quien mira puede ver animales. */
export function enlacesDeAnimalesDeCompra(animales: AnimalDeCompra[], puedeVerAnimales: boolean): ElementoConEnlace[] {
  return animales.map((animal) => ({
    clave: animal.id,
    texto: animal.arete ?? 'Sin arete',
    detalle: `${nombreDeCategoria(animal.categoria)}${animal.estado === 'dado_de_baja' ? ' · ya salió del hato' : ''}`,
    destino: puedeVerAnimales ? { name: 'ganaderia.animales.ficha', params: { animalId: animal.id } } : null,
  }));
}

/** Las bajas de una venta; cada una lleva a su ficha si quien mira puede ver bajas. */
export function enlacesDeBajasDeVenta(bajas: Baja[], puedeVerBajas: boolean): ElementoConEnlace[] {
  return bajas.map((baja) => ({
    clave: baja.id,
    texto: baja.animalArete ?? (baja.categoria ? nombreDeCategoria(baja.categoria) : 'Animal sin arete'),
    detalle: baja.cabezas > 1 ? `${baja.cabezas} cabezas` : '',
    destino: puedeVerBajas ? { name: 'ganaderia.bajas.ficha', params: { bajaId: baja.id } } : null,
  }));
}

/** A dónde lleva «Ver el documento» y qué permiso pide: en Ventas y cobros el id guardado es el de la venta. */
export function enlaceDelDocumentoDeVenta(
  modulo: ModuloDeDocumentoDeVenta,
  id: string,
): { destino: RouteLocationRaw; permiso: string } {
  if (modulo === 'libro-de-ventas')
    return {
      destino: { name: 'libro-de-ventas.documentos.ficha', params: { documentoId: id } },
      permiso: 'libro-de-ventas.documentos.ver',
    };
  return {
    destino: { name: 'cuentas-por-cobrar.venta', params: { ventaId: id } },
    permiso: 'cuentas-por-cobrar.ventas.ver',
  };
}
