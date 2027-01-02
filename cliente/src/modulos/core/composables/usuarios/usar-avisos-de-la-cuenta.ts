import { computed, ref, watch } from 'vue';
import { usarAvisos } from '../../almacenes/avisos';
import { usarSesion } from '../../almacenes/sesion';
import { apiAvisosDeLaCuenta, type AvisosPendientes } from '../../servicios/avisos-de-la-cuenta.api';

const NINGUNO: AvisosPendientes = { avisos: [], personas: null };

const mensajeDe = (error: unknown, siFalta: string) => (error instanceof Error ? error.message : siFalta);

/** Soporte no tiene avisos, y con una contraseña pendiente el servidor todavía no los muestra. */
function empresaConAvisos(sesion: ReturnType<typeof usarSesion>): string | null {
  if (sesion.esSuperacceso || sesion.debeCambiarContrasena) return null;
  return sesion.empresa?.id ?? null;
}

function usarPendientes() {
  const sesion = usarSesion();
  const avisos = usarAvisos();
  const pendientes = ref<AvisosPendientes>(NINGUNO);

  async function cargar(): Promise<void> {
    const empresaId = empresaConAvisos(sesion);
    pendientes.value = NINGUNO;
    if (!empresaId) return;
    try {
      const recibidos = await apiAvisosDeLaCuenta.listar();
      if (sesion.empresa?.id === empresaId) pendientes.value = recibidos;
    } catch (error) {
      avisos.error(mensajeDe(error, 'No se pudieron leer los avisos de la cuenta.'));
    }
  }

  watch(() => sesion.empresa?.id, cargar, { immediate: true });
  return { pendientes, cargar };
}

/**
 * Los avisos del fin del alta y de las recuperaciones de contraseña de la cuenta activa. Se piden al entrar y al
 * cambiar de empresa; quedan fijos hasta marcar «Entendido» y, ya marcados, reducidos mientras dure su plazo, solo en
 * Inicio.
 */
export function usarAvisosDeLaCuenta(enInicio: () => boolean = () => true) {
  const sesion = usarSesion();
  const avisos = usarAvisos();
  const { pendientes, cargar } = usarPendientes();

  async function entender(id: string): Promise<void> {
    try {
      await apiAvisosDeLaCuenta.entender(id);
      await cargar();
    } catch (error) {
      avisos.error(mensajeDe(error, 'No se pudo marcar el aviso.'));
    }
  }

  return {
    lista: computed(() => pendientes.value.avisos.filter((aviso) => !aviso.entendidoEn || enInicio())),
    personas: computed(() => pendientes.value.personas),
    hayOtrosUsuarios: computed(() => pendientes.value.hayOtrosUsuarios ?? false),
    puedeVerUsuarios: computed(() => sesion.puede('usuarios.ver')),
    entender,
  };
}
