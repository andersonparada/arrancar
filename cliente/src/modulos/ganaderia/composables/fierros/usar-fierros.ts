import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarEliminacionDeCatalogo } from '../usar-eliminacion-de-catalogo';
import { apiFierros, type Fierro } from '../../servicios/fierros.api';
import { usarArchivosDeFierro } from './usar-archivos-de-fierro';
import { datosDeFierro, edicionDe, type EdicionDeFierro } from './edicion-de-fierro';

const SIN_REGISTROS: Fierro[] = [];

const guardarFierro = (edicion: EdicionDeFierro) =>
  edicion.id ? apiFierros.actualizar(edicion.id, datosDeFierro(edicion)) : apiFierros.crear(datosDeFierro(edicion));

/** La ventana de los fierros: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeFierros(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeFierro>({ ...edicionDe(), abierta: false });

  function abrir(fierro?: Fierro): void {
    edicion.value = edicionDe(fierro);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    if (!(await enviar(() => guardarFierro(edicion.value)))) return;
    avisos.exito(esNuevo ? 'Fierro registrado.' : 'Fierro actualizado.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Los fierros de la empresa: listarlos, registrarlos y editarlos en una ventana. */
export function usarFierros() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiFierros.listar(), SIN_REGISTROS, 'No se pudieron cargar los fierros.');
  const ventana = usarVentanaDeFierros(cargar);
  const { eliminar } = usarEliminacionDeCatalogo<Fierro>(
    {
      titulo: 'Eliminar fierro',
      nombreConArticulo: 'el fierro',
      aviso: 'Fierro eliminado.',
      nombreDe: (registro) => registro.nombre,
      eliminar: (registro) => apiFierros.eliminar(registro.id),
    },
    cargar,
  );

  const intercambio = usarIntercambio(apiFierros.intercambio, cargar);

  const archivos = usarArchivosDeFierro(registros, cargar);

  return { registros, cargando, cargar, intercambio, eliminar, archivos, ...ventana };
}
