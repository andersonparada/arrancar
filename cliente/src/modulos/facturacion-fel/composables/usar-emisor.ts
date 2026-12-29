import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiEmisor, type DatosDelEmisor, type Resolucion } from '../servicios/emisor.api';
import { nuevaResolucion } from './edicion-del-emisor';

const traer = async () => {
  const [emisor, resoluciones] = await Promise.all([apiEmisor.obtener(), apiEmisor.resoluciones()]);
  return { emisor, resoluciones };
};

function usarResoluciones(cargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const alta = ref({ abierta: false, datos: nuevaResolucion() });
  const cierre = ref({ abierta: false, id: '', vigenteHasta: '' });

  const abrirAlta = () => {
    errores.value = {};
    alta.value = { abierta: true, datos: nuevaResolucion() };
  };
  const abrirCierre = ({ id }: Resolucion) => {
    errores.value = {};
    cierre.value = { abierta: true, id, vigenteHasta: '' };
  };

  async function registrar(): Promise<void> {
    if (!(await enviar(() => apiEmisor.registrar(alta.value.datos)))) return;
    alta.value.abierta = false;
    await cargar();
  }

  async function cerrar(): Promise<void> {
    const { id, vigenteHasta } = cierre.value;
    if (!(await enviar(() => apiEmisor.cerrar(id, vigenteHasta)))) return;
    cierre.value.abierta = false;
    await cargar();
  }

  return { alta, cierre, enviando, errores, abrirAlta, abrirCierre, registrar, cerrar };
}

const SIN_DATOS = { emisor: { esDePractica: false, correoDeCopia: null } as DatosDelEmisor, resoluciones: [] };

/** Los datos y el correo que se está escribiendo. */
function usarDatosDelEmisor() {
  const correoDeCopia = ref('');
  const carga = usarCarga<{ emisor: DatosDelEmisor; resoluciones: Resolucion[] }>(
    async () => {
      const traido = await traer();
      correoDeCopia.value = traido.emisor.correoDeCopia ?? '';
      return traido;
    },
    SIN_DATOS,
    'No se pudieron cargar los datos del emisor.',
  );
  return { ...carga, correoDeCopia };
}

export function usarEmisor() {
  const avisos = usarAvisos();
  const { datos, cargando, cargar, correoDeCopia } = usarDatosDelEmisor();
  const { enviar, errores, enviando } = usarFormulario();

  async function guardarCorreo(): Promise<void> {
    if (!(await enviar(() => apiEmisor.guardar(correoDeCopia.value)))) return;
    avisos.exito('Guardado.');
    await cargar();
  }

  async function marcarPractica(esDePractica: boolean): Promise<void> {
    if (await enviar(() => apiEmisor.marcarPractica(esDePractica))) await cargar();
  }

  return {
    emisor: computed(() => datos.value.emisor),
    registradas: computed(() => datos.value.resoluciones),
    cargando,
    correoDeCopia,
    erroresDelCorreo: errores,
    guardando: enviando,
    guardarCorreo,
    marcarPractica,
    resoluciones: usarResoluciones(cargar),
  };
}
