import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiReproduccion, type Diagnostico, type Servicio } from '../../servicios/reproduccion.api';
import type { ActividadDeManga } from './actividades-de-manga';
import { NOMBRES_DE_RESULTADO, NOMBRES_DE_TIPO_DE_SERVICIO } from './textos-de-reproduccion';

/** Lo que ya quedó registrado en la manga: a quién, qué se dijo y, si se puede, cómo deshacerlo. */
export interface HechoDeLaManga {
  id: string;
  animalId: string;
  rotulo: string;
  resumen: string;
  /** Quita el registro del servidor; `null` si eso no se hace desde la manga (se corrige en la ficha). */
  deshacer: (() => Promise<unknown>) | null;
}

export const hechoDelServicio = (servicio: Servicio, rotulo: string): HechoDeLaManga => ({
  id: servicio.id,
  animalId: servicio.hembraId,
  rotulo,
  resumen: NOMBRES_DE_TIPO_DE_SERVICIO[servicio.tipo],
  deshacer: () => apiReproduccion.eliminarServicio(servicio.id),
});

export const hechoDelDiagnostico = (diagnostico: Diagnostico, rotulo: string): HechoDeLaManga => ({
  id: diagnostico.id,
  animalId: diagnostico.hembraId,
  rotulo,
  resumen: `${NOMBRES_DE_RESULTADO[diagnostico.resultado]}${
    diagnostico.diasDeGestacion === null ? '' : ` · ${diagnostico.diasDeGestacion} días`
  }`,
  deshacer: () => apiReproduccion.eliminarDiagnostico(diagnostico.id),
});

/** Lo ya registrado en la jornada; destete y arete no guardan la jornada, así que no se pueden recuperar. */
async function hechosDeLaJornada(actividad: ActividadDeManga, jornadaId: string): Promise<HechoDeLaManga[] | null> {
  if (actividad === 'servicios') {
    const servicios = await apiReproduccion.serviciosDeLaJornada(jornadaId);
    return servicios.map((servicio) => hechoDelServicio(servicio, servicio.arete ?? 'Sin arete'));
  }
  if (actividad === 'palpacion') {
    const diagnosticos = await apiReproduccion.diagnosticosDeLaJornada(jornadaId);
    return diagnosticos.map((d) => hechoDelDiagnostico(d, d.arete ?? 'Sin arete'));
  }
  return null;
}

/** La lista de lo registrado en la manga, lo más reciente arriba, con «Deshacer» para lo que se puede quitar. */
export function usarHechosDeLaManga() {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();
  const hechos = ref<HechoDeLaManga[]>([]);

  async function deshacer(hecho: HechoDeLaManga): Promise<void> {
    if (!hecho.deshacer || !(await enviar(hecho.deshacer))) return;
    hechos.value = hechos.value.filter((candidato) => candidato.id !== hecho.id);
    avisos.exito(`Se deshizo el registro de ${hecho.rotulo}.`);
  }

  async function recuperar(actividad: ActividadDeManga, jornadaId: string): Promise<void> {
    try {
      hechos.value = (await hechosDeLaJornada(actividad, jornadaId)) ?? hechos.value;
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo recuperar lo registrado en esta manga.');
    }
  }

  const limpiar = (): void => {
    hechos.value = [];
  };
  const agregar = (hecho: HechoDeLaManga): void => {
    hechos.value = [hecho, ...hechos.value];
  };

  return { hechos, agregar, limpiar, deshacer, recuperar };
}
