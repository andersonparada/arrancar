import { onBeforeUnmount, onMounted, ref } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { ApiSesion } from '@/modulos/core/servicios/sesion.api';

const EVENTOS_DE_ACTIVIDAD = ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const;
const CLAVE_DE_MINUTOS = 'cuentas-por-cobrar.mostrador.minutos_de_bloqueo';
const MINUTOS_POR_OMISION = 5;

/**
 * Para entrar de nuevo se usa un cliente aparte: un 401 por contraseña equivocada no debe sacar a la persona de la
 * pantalla (el cliente común lo toma por sesión perdida y vuelve al inicio, y se perdería la venta en curso).
 */
const apiParaEntrar = new ApiSesion(new ClienteHttp());

/** Cuenta la inactividad y avisa cuando pasan los minutos de la empresa; cualquier toque o tecla la reinicia. */
function usarInactividad(alExpirar: () => void, pausado: () => boolean) {
  const sesion = usarSesion();
  let temporizador: ReturnType<typeof setTimeout> | undefined;

  function reiniciar(): void {
    clearTimeout(temporizador);
    const minutos = sesion.config(CLAVE_DE_MINUTOS, MINUTOS_POR_OMISION);
    temporizador = setTimeout(() => (pausado() ? reiniciar() : alExpirar()), minutos * 60_000);
  }

  onMounted(() => {
    EVENTOS_DE_ACTIVIDAD.forEach((evento) => window.addEventListener(evento, reiniciar, { passive: true }));
    reiniciar();
  });
  onBeforeUnmount(() => {
    clearTimeout(temporizador);
    EVENTOS_DE_ACTIVIDAD.forEach((evento) => window.removeEventListener(evento, reiniciar));
  });
  return reiniciar;
}

/**
 * Bloqueo del mostrador por inactividad y cambio rápido de usuario (§4.8): el celular suele ser compartido, y `vendida_por`
 * debe probar quién vendió. Volver o cambiar de persona pide usuario y contraseña; no hay clave corta aparte.
 * @param alCambiarDeUsuario se llama cuando entra otra persona, para que no herede el carrito ni el catálogo del anterior.
 */
export function usarBloqueoDelMostrador(opciones: { pausado: () => boolean; alCambiarDeUsuario: () => void }) {
  const sesion = usarSesion();
  const formulario = usarFormulario();
  const bloqueado = ref(false);
  const reiniciar = usarInactividad(() => (bloqueado.value = true), opciones.pausado);

  async function entrar(usuario: string, contrasena: string): Promise<void> {
    const anterior = sesion.usuario?.id;
    await formulario.enviar(async () => {
      await apiParaEntrar.iniciarSesion(usuario.trim(), contrasena);
      await sesion.cargar();
      bloqueado.value = false;
      if (sesion.usuario?.id !== anterior) opciones.alCambiarDeUsuario();
      reiniciar();
    });
  }

  return {
    bloqueado,
    entrando: formulario.enviando,
    errores: formulario.errores,
    bloquear: () => (bloqueado.value = true),
    entrar,
  };
}
