import { computed, reactive, ref, type ComputedRef, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiFunciones } from '../../servicios/funciones.api';
import type { Funciones, NombreDeFuncion } from '../../servicios/tipos-de-funciones';
import { RUTA_SIN_CARTERA } from '../../sin-cartera-del-modulo';
import { avisoDePagosDuranteElApagado, VENTANA_SIN_CARTERA } from '../../textos-de-sin-cartera';
import {
  aplicarCambios,
  armarCambio,
  cambiosEntre,
  conFuncion,
  datosVacios,
  FuncionesCambiaron,
  hayCambios,
  mismasFunciones,
  pedidoPorElError,
  resumenDeCambios,
  type CambiosVistos,
  type DatosDelCambio,
} from './edicion-de-funciones';

const APAGADAS: Funciones = { caja: false, credito: false, cartera: false, controlDeExistencias: false };

/**
 * Vuelve a leer el servidor justo antes de enviar: si ya no es lo que se mostró, no guarda (se perdería el cambio de
 * otra persona); si es igual, aplica solo lo elegido sobre ese estado. Si el servidor pide el conteo o a la segunda
 * persona, deja la pantalla lista para pedirlos.
 */
async function enviarCambio(estado: EstadoDelCambio, actuales: Funciones): Promise<void> {
  const { datos, cambios } = estado;
  const vigentes = await apiFunciones.obtener();
  if (!mismasFunciones(vigentes, actuales)) throw new FuncionesCambiaron();
  try {
    const guardadas = await apiFunciones.cambiar(armarCambio(aplicarCambios(vigentes, cambios.value), datos));
    guardadas?.avisos?.forEach((aviso) => usarAvisos().info(aviso));
  } catch (error) {
    if (error instanceof ErrorApi) Object.assign(datos, pedidoPorElError(error.codigo));
    throw error;
  }
}

type Enviar = (accion: () => Promise<unknown>) => Promise<boolean>;

/** Envía el cambio e informa si falló porque otra persona cambió las funciones (entonces hay que recargar). */
async function enviarVigilando(estado: EstadoDelCambio, enviar: Enviar) {
  const visto = { ...estado.actuales.value };
  let cambiaron = false;
  const registrar = (error: unknown): never => {
    cambiaron = error instanceof FuncionesCambiaron;
    throw error;
  };
  const enviado = await enviar(() => enviarCambio(estado, visto).catch(registrar));
  return { enviado, cambiaron };
}

interface EstadoDelCambio {
  funciones: ComputedRef<Funciones>;
  actuales: Ref<Funciones>;
  cambios: ComputedRef<CambiosVistos>;
  datos: DatosDelCambio;
  descartar: () => void;
  recargar: () => Promise<void>;
}

/** Al encender la cartera, lo que quedó fuera se ingresa desde su bandeja: se ofrece ir a ella. */
function enlaceABandeja(conCartera: boolean) {
  const sesion = usarSesion();
  const puedeIngresar =
    sesion.moduloActivo('libro-de-ventas') && sesion.puede('cuentas-por-cobrar.documentos.ingresar-sin-auxiliar');
  return conCartera && puedeIngresar ? { texto: VENTANA_SIN_CARTERA.irALaBandeja, ruta: RUTA_SIN_CARTERA } : undefined;
}

/** El resumen de lo que cambia; al encender la cartera, con lo que hay que saber antes de ingresar lo de atrás. */
function mensajeDelCambio(cambios: CambiosVistos, conBancos: boolean): string {
  const lineas = resumenDeCambios(cambios);
  if (cambios.enciende.includes('cartera')) lineas.push(avisoDePagosDuranteElApagado(conBancos));
  return lineas.join('\n');
}

/** Olvida lo elegido y vuelve a leer las funciones y el menú. */
async function recargarFunciones(estado: EstadoDelCambio, sesion: ReturnType<typeof usarSesion>): Promise<void> {
  estado.descartar();
  await Promise.all([estado.recargar(), sesion.cargar()]);
}

/** Confirma con el resumen, envía y, si salió bien, refresca la pantalla y el menú (la sesión trae las funciones). */
function usarGuardado(estado: EstadoDelCambio) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const formulario = usarFormulario();

  const recargarTodo = () => recargarFunciones(estado, sesion);

  async function guardar(): Promise<void> {
    const { cambios } = estado;
    const confirmado = await avisos.confirmar({
      titulo: 'Cambiar las funciones',
      mensaje: mensajeDelCambio(cambios.value, sesion.moduloActivo('bancos')),
      textoConfirmar: 'Cambiar funciones',
      peligroso: cambios.value.apaga.length > 0,
    });
    if (!confirmado) return;
    const enlace = enlaceABandeja(cambios.value.enciende.includes('cartera'));
    const { enviado, cambiaron } = await enviarVigilando(estado, formulario.enviar);
    if (cambiaron) await recargarTodo();
    if (!enviado) return;
    await recargarTodo();
    avisos.exito('Las funciones quedaron guardadas.', enlace);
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
  const guardado = usarGuardado({ funciones, actuales, cambios, datos, descartar, recargar: cargar });
  const cambiarFuncion = (nombre: NombreDeFuncion, encendida: boolean): void => {
    elegidas.value = conFuncion(funciones.value, nombre, encendida);
  };
  const hayQueGuardar = computed(() => hayCambios(cambios.value));

  return { funciones, datos, cargando, fallo, cargar, cambios, hayQueGuardar, cambiarFuncion, descartar, ...guardado };
}
