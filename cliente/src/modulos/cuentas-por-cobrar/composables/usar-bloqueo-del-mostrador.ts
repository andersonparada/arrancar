import { nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { ApiSesion } from '@/modulos/core/servicios/sesion.api';
import { aislarDe, type NodoAislable } from './aislar-pantalla';
import { entrarConservandoEmpresa } from './cambio-de-usuario';
import { almacenDeBloqueo, hayBloqueo, marcarBloqueo, quitarBloqueo } from './estado-de-bloqueo';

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

/** Marca de la pantalla de bloqueo en el documento (la pone `PantallaBloqueada`). */
const SELECTOR_DE_LA_PANTALLA = '[data-pantalla-bloqueada]';

/**
 * El bloqueo vive también en la pestaña (no solo en memoria) y, mientras dura, todo el documento menos la pantalla de
 * bloqueo queda inerte: recargar, volver atrás o usar Tab hacia una ventana fuera de la página no lo saltan.
 */
function usarEstadoDelBloqueo() {
  const sesion = usarSesion();
  const bloqueado = ref(hayBloqueo(almacenDeBloqueo(), sesion.usuario?.id));
  let liberar: (() => void) | undefined;

  async function aislar(): Promise<void> {
    liberar?.();
    liberar = undefined;
    if (!bloqueado.value) return;
    await nextTick();
    const pantalla = document.querySelector<HTMLElement>(SELECTOR_DE_LA_PANTALLA);
    // Los hermanos son `Element`, que en los tipos del DOM aún no declara `inert` aunque todos los navegadores lo tienen.
    if (pantalla) liberar = aislarDe(pantalla as unknown as NodoAislable);
  }

  watch(bloqueado, (valor) => {
    if (valor) marcarBloqueo(almacenDeBloqueo(), sesion.usuario?.id);
    else quitarBloqueo(almacenDeBloqueo());
    void aislar();
  });
  onMounted(() => void aislar());
  onBeforeUnmount(() => liberar?.());
  // Atrás o un enlace no sacan del bloqueo: solo entrar con usuario y contraseña (o no tener sesión) lo hace.
  onBeforeRouteLeave(() => !(bloqueado.value && sesion.usuario));
  return bloqueado;
}

/** Con la contraseña pendiente la página ya se desmontó y su vigilante no quita la marca: se quita aquí. */
function desbloquear(bloqueado: Ref<boolean>): void {
  bloqueado.value = false;
  quitarBloqueo(almacenDeBloqueo());
}

/**
 * Bloqueo del mostrador por inactividad y cambio rápido de usuario (§4.8): el celular suele ser compartido, y `vendida_por`
 * debe probar quién vendió. Volver o cambiar de persona pide usuario y contraseña; no hay clave corta aparte.
 * @param alCambiarDeUsuario se llama cuando entra otra persona, para que no herede el carrito ni el catálogo del anterior.
 */
export function usarBloqueoDelMostrador(opciones: { pausado: () => boolean; alCambiarDeUsuario: () => void }) {
  const sesion = usarSesion();
  const formulario = usarFormulario();
  const bloqueado = usarEstadoDelBloqueo();
  const reiniciar = usarInactividad(() => (bloqueado.value = true), opciones.pausado);

  /** El servidor cierra la sesión anterior al abrir la nueva; la empresa en que se vendía se conserva. */
  async function entrar(usuario: string, contrasena: string): Promise<void> {
    const anterior = sesion.usuario?.id;
    const entro = await formulario.enviar(async () => {
      const credenciales = { usuario: usuario.trim(), contrasena, empresaId: sesion.empresa?.id };
      await entrarConservandoEmpresa(apiParaEntrar, credenciales, sesion.limpiar);
      await sesion.cargar();
    });
    if (!entro) return;
    desbloquear(bloqueado);
    // Con la contraseña por cambiar, la aplicación ya salió del mostrador.
    if (sesion.debeCambiarContrasena) return;
    if (sesion.usuario?.id !== anterior) opciones.alCambiarDeUsuario();
    reiniciar();
  }

  return {
    bloqueado,
    entrando: formulario.enviando,
    errores: formulario.errores,
    bloquear: () => (bloqueado.value = true),
    entrar,
  };
}
