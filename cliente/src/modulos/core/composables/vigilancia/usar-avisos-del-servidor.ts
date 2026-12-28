import { computed, ref, watch } from 'vue';
import { usarSesion } from '../../almacenes/sesion';
import { contactoDeSoporte } from '../../ayuda/ayuda-de-pantalla';
import { apiVigilancia, type EstadoDelServidor } from '../../servicios/vigilancia.api';
import { fraseDelAviso } from './textos-del-servidor';

/** Los mismos que ven el aviso de respaldos: soporte y, en la empresa, quien tenga su permiso. */
function consultaDe(sesion: ReturnType<typeof usarSesion>): (() => Promise<EstadoDelServidor>) | null {
  if (!sesion.autenticado || sesion.debeCambiarContrasena) return null;
  if (sesion.esSuperacceso) return () => apiVigilancia.paraSoporte();
  return sesion.empresa && sesion.puede('respaldos.ver') ? () => apiVigilancia.paraLaEmpresa() : null;
}

/**
 * Lo que anda mal en el servidor y la versión instalada. Se pide al entrar, al cambiar de empresa y al volver al inicio.
 * @param enInicio si está a la vista la pantalla de inicio.
 */
export function usarAvisosDelServidor(enInicio: () => boolean) {
  const sesion = usarSesion();
  const estado = ref<EstadoDelServidor | null>(null);

  async function cargar(): Promise<void> {
    const consulta = consultaDe(sesion);
    // Si falla no se dice nada: sin conexión o sin servidor ya lo avisan otras piezas.
    estado.value = consulta ? await consulta().catch(() => null) : null;
  }

  watch([() => sesion.usuario?.id, () => sesion.empresa?.id, () => enInicio()], cargar, { immediate: true });

  return {
    frases: computed(() => estado.value?.avisos.map(fraseDelAviso) ?? []),
    version: computed(() => estado.value?.version ?? null),
    /** A quién llamar; a soporte no se le dice que llame a soporte. */
    aQuienLlamar: computed(() =>
      sesion.esSuperacceso
        ? null
        : `Avise a soporte. ${contactoDeSoporte(sesion.config<string>('core.ayuda.contacto_de_soporte', ''))}`,
    ),
  };
}
