import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiTiposDeLabor, type ListaDeLabores } from '../../servicios/tipos-de-labor.api';
import {
  mensajeDeAgregadas,
  seleccionDe,
  SIN_SELECCION,
  solicitudDe,
  type SeleccionDeLabores,
} from './seleccion-de-labores';

/** Las listas por cultivo, por nombre; sin permiso de crear no se piden. */
function usarListas(puedeCrear: boolean) {
  const obtener = async () => {
    const listas = puedeCrear ? await apiTiposDeLabor.sugeridas() : [];
    return [...listas].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  };
  return usarCarga(obtener, [] as ListaDeLabores[], 'No se pudieron cargar las listas de labores por cultivo.');
}

/** El botón «Agregar las labores de…»: abre la lista del cultivo al día y agrega lo marcado. */
export function usarLaboresSugeridas(alAgregar: () => Promise<void>) {
  const sesion = usarSesion();
  const avisos = usarAvisos();
  const puedeEditar = computed(() => sesion.puede('cultivos.tipos-de-labor.editar'));
  const { datos: listas, fallo, cargar } = usarListas(sesion.puede('cultivos.tipos-de-labor.crear'));
  const { enviando, enviar } = usarFormulario();
  const seleccion = ref<SeleccionDeLabores>(SIN_SELECCION);

  async function abrir(clave: string): Promise<void> {
    await cargar();
    const lista = listas.value.find((candidata) => candidata.clave === clave);
    if (lista && !fallo.value) seleccion.value = seleccionDe(lista);
  }

  const cerrar = (): void => void (seleccion.value = { ...seleccion.value, abierta: false });

  async function agregar(): Promise<void> {
    const solicitud = solicitudDe(seleccion.value, puedeEditar.value);
    const correcto = await enviar(async () => {
      avisos.exito(mensajeDeAgregadas(await apiTiposDeLabor.agregarSugeridas(solicitud)));
    });
    if (!correcto) return;
    cerrar();
    await alAgregar();
  }

  return { listas, seleccion, puedeEditar, enviando, abrir, cerrar, agregar };
}
