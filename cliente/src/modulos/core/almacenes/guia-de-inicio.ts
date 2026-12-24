import { defineStore } from 'pinia';
import { computed, ref, watch, type Ref } from 'vue';
import {
  almacenDelNavegador,
  claveDeLaGuia,
  conocerGrupos,
  guardarEstadoDeLaGuia,
  leerEstadoDeLaGuia,
  mostrarTodosLosGrupos,
  omitirPaso,
  ocultarGrupo,
  reanudarPaso,
  type EstadoDeLaGuia,
} from '../ayuda/estado-de-la-guia';
import { usarSesion } from './sesion';

/** «Guía de inicio» del menú la pide: se ve aunque ya esté completa, hasta salir de Inicio o cambiar de empresa. */
function usarGuiaPedida(clave: Ref<string | null>) {
  const pedida = ref(false);
  watch(clave, () => (pedida.value = false));
  return pedida;
}

/**
 * Lo que la persona decidió sobre la guía «Primeros pasos» en esta empresa (grupos ocultos y pasos omitidos). Lo
 * comparten Inicio y el botón «Guía de inicio» del menú; se recuerda en el navegador por usuario y empresa.
 */
export const usarGuiaDeInicio = defineStore('guiaDeInicio', () => {
  const sesion = usarSesion();
  const almacen = almacenDelNavegador();
  const clave = computed(() => claveDeLaGuia(sesion.usuario?.id, sesion.empresa?.id));
  const estado = ref<EstadoDeLaGuia>(leerEstadoDeLaGuia(clave.value, almacen));

  const pedida = usarGuiaPedida(clave);

  watch(clave, (nueva) => (estado.value = leerEstadoDeLaGuia(nueva, almacen)));

  function cambiar(nuevo: EstadoDeLaGuia): void {
    estado.value = nuevo;
    guardarEstadoDeLaGuia(clave.value, nuevo, almacen);
  }

  return {
    estado,
    pedida,
    abrir: () => {
      cambiar(mostrarTodosLosGrupos(estado.value));
      pedida.value = true;
    },
    cerrar: () => void (pedida.value = false),
    ocultar: (grupo: string, gruposActuales: string[]) => cambiar(ocultarGrupo(estado.value, grupo, gruposActuales)),
    conocer: (grupos: string[]) => cambiar(conocerGrupos(estado.value, grupos)),
    omitir: (paso: string) => cambiar(omitirPaso(estado.value, paso)),
    reanudar: (paso: string) => cambiar(reanudarPaso(estado.value, paso)),
  };
});
