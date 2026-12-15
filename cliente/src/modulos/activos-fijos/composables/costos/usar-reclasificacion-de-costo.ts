import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import { apiActivos, type Activo } from '../../servicios/activos.api';
import { apiCostos, type Costo } from '../../servicios/costos.api';
import {
  destinosDeReclasificacion,
  erroresDeReclasificacion,
  mensajeDeReclasificacion,
} from './reclasificacion-de-costo';

/** Los activos que pueden recibir el costo, traídos al abrir la ventana, y sus opciones para el selector. */
function usarDestinos(activoId: string) {
  const destinos = ref<Activo[]>([]);
  const opciones = computed(() => opcionesDeRegistros(destinos.value, (a) => `${a.codigo} · ${a.descripcion}`, true));
  const traer = async () => {
    destinos.value = destinosDeReclasificacion(await apiActivos.listar({ estado: 'en_construccion' }), activoId);
  };
  return { opciones, traer };
}

/** Pasar un costo a otro activo en construcción: elegir el destino, decir el motivo y confirmar. */
export function usarReclasificacionDeCosto(activoId: string, alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const costo = ref<Costo | null>(null);
  const destinoId = ref<string | null>(null);
  const motivo = ref('');
  const { opciones, traer } = usarDestinos(activoId);
  const texto = computed(() => (costo.value ? mensajeDeReclasificacion(costo.value) : ''));
  const cerrar = () => (costo.value = null);

  async function pedir(porPasar: Costo): Promise<void> {
    [destinoId.value, motivo.value, errores.value, costo.value] = [null, '', {}, porPasar];
    await traer();
  }

  async function confirmar(): Promise<void> {
    if (!costo.value) return;
    const datos = { activoDestinoId: destinoId.value ?? '', motivo: motivo.value.trim() };
    errores.value = erroresDeReclasificacion(datos);
    if (Object.keys(errores.value).length) return;
    if (!(await enviar(() => apiCostos.reclasificar(costo.value!.id, datos)))) return;
    cerrar();
    avisos.exito('Costo pasado al otro activo.');
    await alCambiar();
  }

  return { costo, destinoId, motivo, opciones, texto, errores, enviando, pedir, confirmar, cerrar };
}

/** Lo que devuelve el composable de reclasificación, para pasarlo a las ventanas. */
export type ReclasificacionDeCosto = ReturnType<typeof usarReclasificacionDeCosto>;
