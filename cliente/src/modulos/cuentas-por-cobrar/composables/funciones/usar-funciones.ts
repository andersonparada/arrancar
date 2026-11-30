import { computed, reactive, ref, type ComputedRef, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiFunciones } from '../../servicios/funciones.api';
import type { Funciones, NombreDeFuncion } from '../../servicios/tipos-de-funciones';
import {
  armarCambio,
  cambiosEntre,
  conFuncion,
  datosVacios,
  hayCambios,
  pedidoPorElError,
  resumenDeCambios,
  type CambiosVistos,
  type DatosDelCambio,
} from './edicion-de-funciones';

const APAGADAS: Funciones = { caja: false, credito: false, cartera: false, controlDeExistencias: false };

/** Manda el cambio; si el servidor pide el conteo o a la segunda persona, deja la pantalla lista para pedirlos. */
async function enviarCambio(funciones: Funciones, datos: DatosDelCambio): Promise<void> {
  try {
    await apiFunciones.cambiar(armarCambio(funciones, datos));
  } catch (error) {
    if (error instanceof ErrorApi) Object.assign(datos, pedidoPorElError(error.codigo));
    throw error;
  }
}

interface EstadoDelCambio {
  funciones: ComputedRef<Funciones>;
  cambios: ComputedRef<CambiosVistos>;
  datos: DatosDelCambio;
  descartar: () => void;
  recargar: () => Promise<void>;
}

/** Confirma con el resumen, envía y, si salió bien, refresca la pantalla y el menú (la sesión trae las funciones). */
function usarGuardado(estado: EstadoDelCambio) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const formulario = usarFormulario();

  async function guardar(): Promise<void> {
    const { cambios, funciones, datos } = estado;
    const confirmado = await avisos.confirmar({
      titulo: 'Cambiar las funciones',
      mensaje: resumenDeCambios(cambios.value).join('\n'),
      textoConfirmar: 'Cambiar funciones',
      peligroso: cambios.value.apaga.length > 0,
    });
    if (!confirmado || !(await formulario.enviar(() => enviarCambio(funciones.value, datos)))) return;
    estado.descartar();
    await Promise.all([estado.recargar(), sesion.cargar()]);
    avisos.exito('Las funciones quedaron guardadas.');
  }

  return { guardar, errores: formulario.errores, enviando: formulario.enviando };
}

/** La pantalla «Funciones de Ventas y cobros»: lo que la empresa tiene, lo que cambia y su envío. */
export function usarFunciones() {
  const mensaje = 'No se pudieron cargar las funciones.';
  const { datos: actuales, cargando, fallo, cargar } = usarCarga(() => apiFunciones.obtener(), APAGADAS, mensaje);
  const elegidas: Ref<Funciones | null> = ref(null);
  const datos = reactive(datosVacios());
  const funciones = computed(() => elegidas.value ?? actuales.value);
  const cambios = computed(() => cambiosEntre(actuales.value, funciones.value));
  const descartar = (): void => {
    elegidas.value = null;
    Object.assign(datos, datosVacios());
  };
  const guardado = usarGuardado({ funciones, cambios, datos, descartar, recargar: cargar });
  const cambiarFuncion = (nombre: NombreDeFuncion, encendida: boolean): void => {
    elegidas.value = conFuncion(funciones.value, nombre, encendida);
  };
  const hayQueGuardar = computed(() => hayCambios(cambios.value));

  return { funciones, datos, cargando, fallo, cargar, cambios, hayQueGuardar, cambiarFuncion, descartar, ...guardado };
}
