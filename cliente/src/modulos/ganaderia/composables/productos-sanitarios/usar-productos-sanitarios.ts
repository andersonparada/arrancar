import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarEliminacionDeCatalogo } from '../usar-eliminacion-de-catalogo';
import { apiProductosSanitarios, type ProductoSanitario } from '../../servicios/productos-sanitarios.api';
import { datosDeProductoSanitario, edicionDe, type EdicionDeProductoSanitario } from './edicion-de-producto-sanitario';

const SIN_REGISTROS: ProductoSanitario[] = [];

const guardarProductoSanitario = (edicion: EdicionDeProductoSanitario) =>
  edicion.id
    ? apiProductosSanitarios.actualizar(edicion.id, datosDeProductoSanitario(edicion))
    : apiProductosSanitarios.crear(datosDeProductoSanitario(edicion));

/** La ventana de los productos sanitarios: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeProductosSanitarios(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeProductoSanitario>({ ...edicionDe(), abierta: false });

  function abrir(productoSanitario?: ProductoSanitario): void {
    edicion.value = edicionDe(productoSanitario);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    if (!(await enviar(() => guardarProductoSanitario(edicion.value)))) return;
    avisos.exito(esNuevo ? 'Producto sanitario registrado.' : 'Producto sanitario actualizado.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Los productos sanitarios de la empresa: listarlos, registrarlos y editarlos en una ventana. */
export function usarProductosSanitarios() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(
    () => apiProductosSanitarios.listar(),
    SIN_REGISTROS,
    'No se pudieron cargar los productos sanitarios.',
  );
  const ventana = usarVentanaDeProductosSanitarios(cargar);
  const { eliminar } = usarEliminacionDeCatalogo<ProductoSanitario>(
    {
      titulo: 'Eliminar producto sanitario',
      nombreConArticulo: 'el producto sanitario',
      aviso: 'Producto sanitario eliminado.',
      nombreDe: (registro) => registro.nombre,
      eliminar: (registro) => apiProductosSanitarios.eliminar(registro.id),
    },
    cargar,
  );

  const intercambio = usarIntercambio(apiProductosSanitarios.intercambio, cargar);

  return { registros, cargando, cargar, intercambio, eliminar, ...ventana };
}
