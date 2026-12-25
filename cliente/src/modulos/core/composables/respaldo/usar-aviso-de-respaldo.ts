import { computed, ref, watch } from 'vue';
import { usarAvisos } from '../../almacenes/avisos';
import { usarSesion } from '../../almacenes/sesion';
import { apiRespaldo, type RespaldoParaLaEmpresa, type RespaldoParaSoporte } from '../../servicios/respaldo.api';
import { detalleDeRespaldo } from './aviso-de-respaldo';

type Respaldo = RespaldoParaLaEmpresa | RespaldoParaSoporte;

/** Qué se le puede preguntar a quien entró: soporte, todo; en la empresa, con el permiso. Si no, nada. */
function consultaDe(sesion: ReturnType<typeof usarSesion>): (() => Promise<Respaldo>) | null {
  if (!sesion.autenticado || sesion.debeCambiarContrasena) return null;
  if (sesion.esSuperacceso) return () => apiRespaldo.paraSoporte();
  return sesion.empresa && sesion.puede('respaldos.ver') ? () => apiRespaldo.paraLaEmpresa() : null;
}

/**
 * Cómo van los respaldos del servidor. Se pide al entrar, al cambiar de empresa y al volver al inicio.
 * @param enInicio si está a la vista la pantalla de inicio.
 */
export function usarAvisoDeRespaldo(enInicio: () => boolean) {
  const sesion = usarSesion();
  const avisos = usarAvisos();
  const respaldo = ref<Respaldo | null>(null);

  async function cargar(): Promise<void> {
    const consulta = consultaDe(sesion);
    if (!consulta) return void (respaldo.value = null);
    try {
      respaldo.value = await consulta();
    } catch (error) {
      respaldo.value = null;
      avisos.error(error instanceof Error ? error.message : 'No se pudo consultar el estado de los respaldos.');
    }
  }

  watch([() => sesion.usuario?.id, () => sesion.empresa?.id, () => enInicio()], cargar, { immediate: true });

  const atrasado = computed(() => respaldo.value?.vigilado === true && !respaldo.value.alDia);
  return {
    atrasado,
    /** Solo en la empresa: soporte no necesita que le digan que todo va bien. */
    alDia: computed(() => !sesion.esSuperacceso && respaldo.value?.vigilado === true && respaldo.value.alDia),
    detalle: computed(() =>
      atrasado.value && respaldo.value && 'problemas' in respaldo.value ? detalleDeRespaldo(respaldo.value) : [],
    ),
  };
}
