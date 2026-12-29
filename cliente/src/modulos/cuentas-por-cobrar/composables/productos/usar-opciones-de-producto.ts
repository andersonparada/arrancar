import { onMounted, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import {
  apiOpcionesDeProducto,
  type ArticuloParaVender,
  type ConceptoDeIngresoParaElegir,
} from '../../servicios/opciones-de-producto.api';
import { apiProductos, type Producto } from '../../servicios/productos.api';

/** Trae una lista de otro módulo; si no se puede (módulo apagado o sin permiso), `null` y el formulario lo explica. */
async function traerOpcional<T>(permiso: string, traer: () => Promise<T[]>): Promise<T[] | null> {
  if (!usarSesion().puede(permiso)) return null;
  return traer().catch(() => null);
}

/**
 * Lo que el formulario del producto necesita para elegir: artículos de Inventarios, conceptos de ingreso del Libro de
 * ventas y los demás productos (para los combos). Lo que no se pueda leer queda en `null`, sin interrumpir el formulario.
 */
export function usarOpcionesDeProducto() {
  const articulos = ref<ArticuloParaVender[] | null>([]);
  const conceptos = ref<ConceptoDeIngresoParaElegir[] | null>([]);
  const productos = ref<Producto[]>([]);
  const exenciones = ref<{ numero: number; texto: string }[]>([]);
  const alMomento = ref<string[]>([]);

  onMounted(async () => {
    if (usarSesion().moduloActivo('facturacion-fel')) {
      exenciones.value = await apiOpcionesDeProducto.escenariosDeExencion().catch(() => []);
    }
    if (usarSesion().moduloActivo('produccion')) {
      alMomento.value = await apiProductos.articulosAlMomento().catch(() => []);
    }
    [articulos.value, conceptos.value, productos.value] = await Promise.all([
      traerOpcional('inventarios.articulos.ver', () => apiOpcionesDeProducto.articulos()),
      traerOpcional('libro-de-ventas.conceptos-de-ingreso.ver', () => apiOpcionesDeProducto.conceptosDeIngreso()),
      apiProductos.listar().catch(() => [] as Producto[]),
    ]);
  });

  return { articulos, conceptos, productos, exenciones, alMomento };
}
