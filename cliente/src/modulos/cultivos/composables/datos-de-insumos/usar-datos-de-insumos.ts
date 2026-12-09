import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiArticulosParaProductos, type ArticuloParaProducto } from '../../servicios/articulos-para-productos.api';
import { apiDatosDeInsumos, type DatosDeInsumoRegistrados } from '../../servicios/datos-de-insumos.api';
import {
  datosDeInsumo,
  edicionDe,
  opcionesDeArticulos,
  type EdicionDeDatosDeInsumo,
} from './edicion-de-datos-de-insumo';

const SIN_REGISTROS: DatosDeInsumoRegistrados[] = [];
const SIN_ARTICULOS: ArticuloParaProducto[] = [];

/** La ventana de datos de insumo: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeDatosDeInsumos(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeDatosDeInsumo>({ ...edicionDe(), abierta: false });

  function abrir(insumo?: DatosDeInsumoRegistrados): void {
    edicion.value = edicionDe(insumo);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const { articuloId } = edicion.value;
    if (!articuloId) {
      errores.value = { articuloId: 'Elija el artículo al que pertenecen estos datos.' };
      return;
    }
    if (!(await enviar(() => apiDatosDeInsumos.guardar(articuloId, datosDeInsumo(edicion.value))))) return;
    avisos.exito('Datos del insumo guardados.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Los datos agronómicos de los insumos: listarlos, registrarlos y editarlos en una ventana. */
export function usarDatosDeInsumos() {
  const puedeVerArticulos = usarSesion().puede('inventarios.articulos.ver');
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiDatosDeInsumos.listar(), SIN_REGISTROS, 'No se pudieron cargar los datos de insumos.');
  const { datos: articulos } = usarCarga(
    () => (puedeVerArticulos ? apiArticulosParaProductos.listar() : Promise.resolve(SIN_ARTICULOS)),
    SIN_ARTICULOS,
    'No se pudieron cargar los artículos.',
  );
  const articulosOpciones = computed(() => opcionesDeArticulos(articulos.value));
  const intercambio = usarIntercambio(apiDatosDeInsumos.intercambio, cargar);
  return {
    registros,
    cargando,
    intercambio,
    articulos: articulosOpciones,
    sinPermisoDeArticulos: !puedeVerArticulos,
    ...usarVentanaDeDatosDeInsumos(cargar),
  };
}
