import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiCastigos } from '../../servicios/castigos.api';
import type { Castigo, PropuestaDeCastigo } from '../../servicios/tipos-de-castigos';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import {
  avisosVisibles,
  castigoNuevo,
  errorDeLaFechaDelCastigo,
  erroresDelCastigo,
  solicitudDeCastigo,
  type EdicionDeCastigo,
  type Revision,
} from './edicion-de-castigo';
import { seguirLaPropuesta } from './seguir-la-propuesta';

/** El castigo ya quedó anotado aunque el archivo falle: se avisa dónde subirlo y no se repite el castigo. */
async function adjuntarSiHay(castigo: Castigo, archivo: File | null): Promise<void> {
  if (!archivo) return;
  try {
    await apiCastigos.adjuntar(castigo.id, archivo);
  } catch (error) {
    const causa = error instanceof Error ? error.message : '';
    usarAvisos().error(
      `El castigo ${castigo.numero} se anotó, pero el archivo no se subió. Súbalo desde la ficha del castigo. ${causa}`,
    );
  }
}

/** Lo que la ventana muestra según lo escrito y lo que respondió el servidor. */
function loQueSeVe(
  { edicion, propuesta }: { edicion: Ref<EdicionDeCastigo>; propuesta: Ref<PropuestaDeCastigo | null> },
  revision: Ref<Revision>,
) {
  const errorDeLaFecha = computed(
    () =>
      propuesta.value && errorDeLaFechaDelCastigo(edicion.value.fecha, propuesta.value, { revision: revision.value }),
  );
  const visibles = computed(() =>
    propuesta.value ? avisosVisibles(propuesta.value, revision.value, errorDeLaFecha.value ?? undefined) : [],
  );
  return { errorDeLaFecha, avisos: visibles, revisando: computed(() => revision.value === 'revisando') };
}

/** La ventana que anota el castigo; no deja el aviso ni la fecha mínima de una revisión que no llegó. */
function ventanaDeCastigo(
  propuesta: Ref<PropuestaDeCastigo | null>,
  { revision, alTerminar }: { revision: () => Revision; alTerminar: () => Promise<unknown> },
) {
  return usarVentanaDeAccion<EdicionDeCastigo, Castigo>({
    inicial: () => castigoNuevo(propuesta.value?.saldo ?? ''),
    validar: (edicion) => erroresDelCastigo(edicion, propuesta.value!, { revision: revision() }),
    enviar: async (edicion) => {
      const castigo = await apiCastigos.registrar(solicitudDeCastigo(propuesta.value!.cargoId, edicion));
      await adjuntarSiHay(castigo, edicion.archivo);
      return castigo;
    },
    exito: ({ numero }) => `Castigo ${numero} anotado.`,
    alTerminar,
  });
}

/** La ventana «Castigar»: pregunta al servidor cuánto se debe y qué advertir antes de abrirla. */
export function usarCastigar(alTerminar: () => Promise<unknown>) {
  const avisos = usarAvisos();
  const propuesta = ref<PropuestaDeCastigo | null>(null);
  const ventana = ventanaDeCastigo(propuesta, { revision: () => seguimiento.revision.value, alTerminar });
  const seguimiento = seguirLaPropuesta(ventana.edicion, propuesta);
  watch(
    () => ventana.edicion.value.fecha,
    () => delete ventana.errores.value.fecha,
  );
  async function abrirPara(cargoId: string): Promise<void> {
    try {
      propuesta.value = await apiCastigos.proponer(cargoId);
      ventana.abrir();
      seguimiento.reiniciar(propuesta.value.saldo);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo preparar el castigo.');
    }
  }
  /** Mientras se revisa el régimen de la fecha escrita no se puede confirmar (tampoco con Enter). */
  const guardar = async (): Promise<void> => {
    if (seguimiento.revision.value !== 'revisando') await ventana.guardar();
  };
  const visto = loQueSeVe({ edicion: ventana.edicion, propuesta }, seguimiento.revision);
  return { ...ventana, ...visto, guardar, propuesta, abrirPara };
}

export type Castigar = ReturnType<typeof usarCastigar>;
