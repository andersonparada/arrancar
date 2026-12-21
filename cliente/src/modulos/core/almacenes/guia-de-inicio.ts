import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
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

/**
 * Lo que la persona decidió sobre la guía «Primeros pasos» en esta empresa (grupos ocultos y pasos omitidos). Lo
 * comparten Inicio y el botón «Guía de inicio» del menú; se recuerda en el navegador por usuario y empresa.
 */
export const usarGuiaDeInicio = defineStore('guiaDeInicio', () => {
  const sesion = usarSesion();
  const almacen = almacenDelNavegador();
  const clave = computed(() => claveDeLaGuia(sesion.usuario?.id, sesion.empresa?.id));
  const estado = ref<EstadoDeLaGuia>(leerEstadoDeLaGuia(clave.value, almacen));

  watch(clave, (nueva) => (estado.value = leerEstadoDeLaGuia(nueva, almacen)));

  function cambiar(nuevo: EstadoDeLaGuia): void {
    estado.value = nuevo;
    guardarEstadoDeLaGuia(clave.value, nuevo, almacen);
  }

  return {
    estado,
    ocultar: (grupo: string, gruposActuales: string[]) => cambiar(ocultarGrupo(estado.value, grupo, gruposActuales)),
    mostrarTodo: () => cambiar(mostrarTodosLosGrupos(estado.value)),
    conocer: (grupos: string[]) => cambiar(conocerGrupos(estado.value, grupos)),
    omitir: (paso: string) => cambiar(omitirPaso(estado.value, paso)),
    reanudar: (paso: string) => cambiar(reanudarPaso(estado.value, paso)),
  };
});
