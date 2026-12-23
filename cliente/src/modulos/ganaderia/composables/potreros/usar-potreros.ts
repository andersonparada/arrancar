import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPotreros, type Potrero } from '../../servicios/potreros.api';
import { datosDePotrero, edicionDePotrero, potreroCerrado, type EdicionDePotrero } from './edicion-de-potrero';
import { vistaDePotreros } from './vista-de-potreros';

/** Las fincas que tienen potreros, por nombre, para filtrar la lista. */
export function opcionesDeFincas(potreros: readonly Potrero[]): { valor: string | null; texto: string }[] {
  const porId = new Map(potreros.map((potrero) => [potrero.localidadId, potrero.localidadNombre]));
  const fincas = [...porId].sort((a, b) => a[1].localeCompare(b[1], 'es'));
  return [{ valor: null, texto: 'Todas las fincas' }, ...fincas.map(([valor, texto]) => ({ valor, texto }))];
}

/** La ventana de los datos ganaderos del potrero: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDePotrero(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDePotrero>(potreroCerrado());

  function abrir(potrero: Potrero): void {
    edicion.value = edicionDePotrero(potrero);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const { parcelaId } = edicion.value;
    if (!parcelaId || !(await enviar(() => apiPotreros.guardar(parcelaId, datosDePotrero(edicion.value))))) return;
    avisos.exito('Potrero actualizado.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Los potreros: la lista con su carga, el filtro por finca y la ventana para editar lo ganadero. */
export function usarPotreros() {
  const {
    datos: todos,
    cargando,
    cargar,
  } = usarCarga(() => apiPotreros.listar(), [] as Potrero[], 'No se pudieron cargar los potreros.');
  const fincaElegida = ref<string | null>(null);
  const verDemas = ref(false);
  const vista = computed(() => vistaDePotreros(todos.value, fincaElegida.value, verDemas.value));

  return {
    registros: computed(() => vista.value.visibles),
    demas: computed(() => vista.value.demas),
    verDemas,
    hayPotreros: computed(() => todos.value.length > 0),
    cargando,
    fincaElegida,
    fincas: computed(() => opcionesDeFincas(todos.value)),
    intercambio: usarIntercambio(apiPotreros.intercambio, cargar),
    ...usarVentanaDePotrero(cargar),
  };
}
