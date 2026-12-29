import { computed, ref, watch, type Ref } from 'vue';
import type { ExistenciasDelMostrador, ProductoDelMostrador } from '../../servicios/mostrador.api';
import { totalesDelCarrito, type LineaDelCarrito } from '../edicion-de-venta';
import { catalogoDe, type Catalogo } from '../existencias-del-mostrador';
import { ajustarLotes, problemaDeLotes } from '../lineas-contra-existencia';
import type { CambioDeLotes } from '../lotes-de-la-linea';
import { detallesPorLinea } from '../lotes-en-pantalla';
import { cambiarLotesDeLinea } from '../edicion-de-venta';
import type { CatalogoConOpciones } from '../opciones-de-venta';
import { porNombre } from '../reglas-del-mostrador';
import { usarOpcionesDeFactura } from './usar-opciones-de-factura';
import { problemaDeConcepto } from './concepto-de-los-renglones';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { comoCarrito, lineaVacia, type LineaEnFactura } from './edicion-de-factura';

/** Los renglones de la factura: agregar, quitar, elegir producto (trae su precio) y lote. */
function usarRenglones(productos: () => ProductoDelMostrador[]) {
  let siguiente = 1;
  const lineas = ref<LineaEnFactura[]>([lineaVacia(siguiente)]);
  const agregar = () => lineas.value.push(lineaVacia(++siguiente));
  const quitar = (indice: number) => lineas.value.splice(indice, 1);

  function elegirProducto(indice: number, productoId: string | null): void {
    const producto = productos().find((candidato) => candidato.id === productoId);
    // El precio pactado se escribe: el guardado es el menor, que no se propone.
    const propuesto = producto?.precioAlVender ? '' : (producto?.precio ?? '');
    const conPrecio = Number(propuesto) > 0 ? propuesto : '';
    lineas.value[indice] = { ...lineas.value[indice]!, productoId, precio: conPrecio, lotes: [], preparados: [] };
  }

  function cambiarLotes(indice: number, parte: string, cambio: CambioDeLotes): void {
    const linea = lineas.value[indice]!;
    lineas.value[indice] = { ...linea, lotes: cambiarLotesDeLinea(linea.lotes, parte, cambio) };
  }

  const reiniciar = () => (lineas.value = [lineaVacia(++siguiente)]);
  return { lineas, agregar, quitar, elegirProducto, cambiarLotes, reiniciar };
}

interface ContraBodega {
  lineas: Ref<LineaEnFactura[]>;
  carrito: Ref<LineaDelCarrito[]>;
  bodega: Ref<ExistenciasDelMostrador | null>;
}

/** Propone el lote de cada renglón (el que vence antes) cuando cambia lo escrito o la bodega. */
function seguirLosLotes({ lineas, carrito, bodega }: ContraBodega, catalogo: Ref<Catalogo>): void {
  watch([carrito, bodega], () => {
    ajustarLotes(carrito.value, catalogo.value, bodega.value).forEach((ajustada, indice) => {
      const lotes = ajustada.lotes ?? [];
      const linea = lineas.value[indice]!;
      if (JSON.stringify(linea.lotes) !== JSON.stringify(lotes)) lineas.value[indice] = { ...linea, lotes };
    });
  });
}

/** Totales, lotes a elegir y lo que impide registrar, renglón por renglón. */
function revisionDeRenglones(
  { lineas, carrito, bodega }: ContraBodega,
  catalogo: Ref<Catalogo>,
  porElegir: Ref<string | null>,
) {
  return {
    totales: computed(() => totalesDelCarrito(carrito.value)),
    detalles: computed(() => detallesPorLinea(carrito.value, catalogo.value, bodega.value)),
    sinConcepto: conceptoQueFalta(lineas, catalogo),
    problemaDeRenglones: computed(
      () => problemaDeLotes(carrito.value, catalogo.value, bodega.value) ?? porElegir.value,
    ),
  };
}

/** El aviso de un producto sin concepto de ingreso, según si quien vende puede asignarlo. */
function conceptoQueFalta(lineas: Ref<LineaEnFactura[]>, catalogo: Ref<Catalogo>) {
  const sesion = usarSesion();
  return computed(() =>
    problemaDeConcepto(lineas.value, catalogo.value, sesion.puede('cuentas-por-cobrar.productos.editar')),
  );
}

/** Los renglones frente a la bodega de la caja: totales, lotes a elegir, avisos de existencia. */
export function usarLineasDeFactura(
  delMostrador: () => CatalogoConOpciones,
  existencias: Ref<ExistenciasDelMostrador | null>,
) {
  const productos = () => [...delMostrador().productos];
  const renglones = usarRenglones(productos);
  const { lineas } = renglones;
  // Un combo no se registra con factura: se escriben sus productos.
  const ofrecidos = computed(() => porNombre(productos().filter((p) => p.activo && p.tipo !== 'combo')));
  const catalogo = computed(() => catalogoDe(productos()));
  const carrito = computed(() =>
    lineas.value.map((linea) => comoCarrito(linea, catalogo.value.get(linea.productoId ?? '')?.nombre ?? '')),
  );
  // Un lote vencido no se ofrece aquí: la factura no lleva su autorización.
  const bodega = computed(() => existencias.value && { ...existencias.value, loteVencido: 'bloquear' as const });

  seguirLosLotes({ lineas, carrito, bodega }, catalogo);
  const opciones = usarOpcionesDeFactura(delMostrador, lineas);

  return {
    ...renglones,
    ofrecidos,
    carrito,
    opciones,
    ...revisionDeRenglones({ lineas, carrito, bodega }, catalogo, opciones.problema),
  };
}
