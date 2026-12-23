import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiOpcionesDeProducto, type ArticuloParaVender } from '../../servicios/opciones-de-producto.api';
import { apiProductos, type Producto } from '../../servicios/productos.api';
import { controlaExistencias } from '../control-de-existencias';
import { opcionesDeArticulos } from './opciones-de-producto';

/** Los artículos para elegir; `null` si no se pueden leer. Se piden al abrir la ventana. */
function usarArticulosParaVincular() {
  const articulos = ref<ArticuloParaVender[] | null>([]);
  async function cargar(): Promise<void> {
    articulos.value = [];
    articulos.value = await apiOpcionesDeProducto.articulos().catch(() => null);
  }
  return { cargar, opciones: computed(() => articulos.value && opcionesDeArticulos(articulos.value, null)) };
}

/** «Vincular a un artículo»: un bien sin existencia pasa a descargar de un artículo de Inventarios. */
export function usarVincularArticulo(producto: Ref<Producto | null>) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const { enviando, errores, enviar } = usarFormulario();
  const abierta = ref(false);
  const { cargar, opciones } = usarArticulosParaVincular();
  const disponible = computed(() => controlaExistencias(sesion) && producto.value?.tipo === 'bien_sin_existencia');

  async function abrir(): Promise<void> {
    errores.value = {};
    abierta.value = true;
    await cargar();
  }

  async function vincular(articuloId: string | null): Promise<void> {
    const actual = producto.value;
    if (!actual) return;
    if (!articuloId) return void (errores.value = { articuloId: 'Elija el artículo.' });
    const hecho = await enviar(async () => {
      producto.value = await apiProductos.vincularArticulo(actual.id, articuloId);
      avisos.exito('Producto vinculado. Desde ahora descarga su existencia al venderse.');
    });
    if (hecho) abierta.value = false;
  }

  return { abierta, disponible, enviando, errores, abrir, vincular, opciones };
}
