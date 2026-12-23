import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiJornadas, type Jornada } from '../../servicios/jornadas.api';
import { accionesDeLaJornada } from './situaciones';

function usarAnulacionDeJornada(jornada: Ref<Jornada | null>, recargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref({ abierta: false, motivo: '' });

  async function guardar(): Promise<void> {
    const id = jornada.value?.id;
    if (!id) return;
    if (!(await enviar(() => apiJornadas.anular(id, edicion.value.motivo.trim())))) return;
    edicion.value.abierta = false;
    usarAvisos().exito('Jornada anulada.');
    await recargar();
  }

  return {
    edicion,
    errores,
    enviando,
    guardar,
    abrir: () => (edicion.value = { abierta: true, motivo: '' }),
    cerrar: () => (edicion.value.abierta = false),
  };
}

/** Lo que la situación de la jornada admite y quien mira tiene permiso de hacer. */
function accionesPermitidas(jornada: Jornada | null, puede: (accion: string) => boolean) {
  const posibles = jornada ? accionesDeLaJornada(jornada.situacion) : { repartir: false, cambiar: false };
  const anular = posibles.cambiar && puede('anular');
  return { repartir: posibles.repartir && puede('repartir'), corregir: anular && puede('crear'), anular };
}

/** La ficha de una jornada: sus datos, quiénes estuvieron y lo que todavía se puede hacer con ella. */
export function usarFichaDeJornada(jornadaId: string) {
  const {
    datos: jornada,
    cargando,
    cargar,
  } = usarCarga<Jornada | null>(() => apiJornadas.obtener(jornadaId), null, 'No se pudo cargar la jornada.');
  const sesion = usarSesion();
  const puede = (accion: string) => sesion.puede(`planilla.jornadas-de-cuadrilla.${accion}`);
  const acciones = computed(() => accionesPermitidas(jornada.value, puede));
  return { jornada, cargando, acciones, anulacion: usarAnulacionDeJornada(jornada, cargar) };
}
