import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiProductosDeCultivo, type ProductoDeCultivo } from '../../servicios/productos-de-cultivo.api';
import {
  avisoDeProductosQuitados,
  conPapel,
  datosDeProductos,
  edicionDeProductos,
  erroresDeArticulosFaltantes,
  PRODUCTOS_CERRADOS,
  renglonNuevo,
  type EdicionDeProductos,
  type RenglonDeProducto,
} from './edicion-de-productos';
import { usarReferenciasDeProductos } from './usar-referencias-de-productos';

const SIN_PRODUCTOS: ProductoDeCultivo[] = [];

/** Los renglones de la ventana: agregar, quitar y cambiar el papel de uno. */
function usarRenglones(edicion: { value: EdicionDeProductos }) {
  const agregar = (): void => {
    edicion.value.renglones.push(renglonNuevo(edicion.value.renglones));
  };
  const quitar = (posicion: number): void => {
    edicion.value.renglones.splice(posicion, 1);
  };
  const cambiarPapel = (posicion: number, papel: RenglonDeProducto['papel']): void => {
    const renglon = edicion.value.renglones[posicion];
    if (renglon) edicion.value.renglones[posicion] = conPapel(renglon, papel);
  };
  return { agregar, quitar, cambiarPapel };
}

/** La ventana de productos: abrirla con lo que el cultivo ya tiene y guardar la lista completa. */
function usarVentanaDeProductos(
  cultivoId: string,
  productos: { value: ProductoDeCultivo[] },
  cargar: () => Promise<void>,
) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeProductos>({ ...PRODUCTOS_CERRADOS });

  function abrir(): void {
    edicion.value = edicionDeProductos(productos.value);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const faltantes = erroresDeArticulosFaltantes(edicion.value.renglones);
    errores.value = faltantes;
    if (Object.keys(faltantes).length > 0) return;
    const accion = () => apiProductosDeCultivo.guardar(cultivoId, datosDeProductos(edicion.value.renglones));
    if (!(await enviar(accion))) return;
    avisos.exito('Productos del cultivo guardados.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar, ...usarRenglones(edicion) };
}

/** Los productos de un cultivo: verlos y reemplazar la lista completa desde una ventana. */
export function usarProductos(cultivoId: string) {
  const sesion = usarSesion();
  const puedeVerArticulos = sesion.puede('inventarios.articulos.ver');
  const {
    datos: productos,
    cargando,
    cargar,
  } = usarCarga(() => apiProductosDeCultivo.listar(cultivoId), SIN_PRODUCTOS, 'No se pudieron cargar los productos.');
  const referencias = usarReferenciasDeProductos(puedeVerArticulos, () => productos.value);
  const ventana = usarVentanaDeProductos(cultivoId, productos, cargar);
  const intercambio = usarIntercambio(apiProductosDeCultivo.intercambio, cargar);
  const aviso = computed(() =>
    avisoDeProductosQuitados(productos.value, ventana.edicion.value.renglones, sesion.moduloActivo('parcelas')),
  );
  return {
    ...{ productos, cargando, referencias, intercambio, aviso },
    ...{ sinPermisoDeArticulos: !puedeVerArticulos, ...ventana },
  };
}
