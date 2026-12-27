import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiEmbargos, type ResumenDeResoluciones } from '../../servicios/embargos.api';
import type { LineaDeMas } from '../../servicios/embargos-de-mas.tipos';
import { tituloDeResolucion } from './edicion-de-resolucion';
import { ENLACE_A_LA_BANDEJA } from './resultado-por-autorizar';
import {
  datosDeDeMas,
  edicionDeDeMas,
  erroresDeDeMas,
  gruposPorCausa,
  lineasGuardadas,
  resumenDeDeMas,
  totalEntregadoDeMas,
  type EdicionDeDeMas,
  type GrupoDeCausa,
} from './retenido-de-mas';

export interface OrdenConDeMas {
  descuentoId: string;
  persona: string;
}

interface Medido {
  lineas: LineaDeMas[];
  resumen: ResumenDeResoluciones | null;
}

/** Lo que se ve de lo medido: por causa, lo guardado, lo entregado y los levantamientos. */
function usarVista(medido: Ref<Medido | null>, orden: Ref<OrdenConDeMas | null>) {
  const lineas = computed(() => medido.value?.lineas ?? []);
  const levantamientos = computed(() =>
    (medido.value?.resumen?.resoluciones ?? [])
      .filter(
        ({ tipo, anulada, descuentoId }) =>
          tipo === 'levantamiento' && !anulada && descuentoId === orden.value?.descuentoId,
      )
      .map((r) => ({ valor: r.id, texto: tituloDeResolucion(r) }))
      .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
  );
  return {
    grupos: computed(() => gruposPorCausa(lineas.value)),
    guardadas: computed(() => lineasGuardadas(lineas.value)),
    entregado: computed(() => totalEntregadoDeMas(lineas.value)),
    pedida: computed(() => !!medido.value?.resumen?.pendientes.some(({ tipo }) => tipo === 'devolver_de_mas')),
    levantamientos,
  };
}

/** Trae lo medido de la orden y descarta lo que llegue si ya se abrió otra. */
function usarMedicion(orden: Ref<OrdenConDeMas | null>) {
  const avisos = usarAvisos();
  const medido = ref<Medido | null>(null);
  const cargando = ref(false);

  async function cargar(): Promise<void> {
    const descuentoId = orden.value?.descuentoId;
    if (!descuentoId) return;
    cargando.value = true;
    try {
      const [{ lineas }, resumen] = await Promise.all([
        apiEmbargos.retenidoDeMas(descuentoId),
        apiEmbargos.resoluciones(descuentoId),
      ]);
      if (orden.value?.descuentoId === descuentoId) medido.value = { lineas, resumen };
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo calcular lo retenido de más.');
    } finally {
      cargando.value = false;
    }
  }
  return { medido, cargando, cargar };
}

/** Escribir y enviar la solicitud de una causa. */
function usarSolicitud(orden: Ref<OrdenConDeMas | null>, despues: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeDeMas | null>(null);

  function empezar({ causa }: GrupoDeCausa, levantamientos: readonly { valor: string }[]): void {
    errores.value = {};
    const ids = levantamientos.map(({ valor }) => valor);
    edicion.value = edicionDeDeMas(causa, ids);
  }

  async function solicitar(grupo: GrupoDeCausa): Promise<void> {
    const actual = edicion.value;
    const suya = orden.value;
    if (!actual || !suya || enviando.value) return;
    errores.value = erroresDeDeMas(actual);
    if (Object.keys(errores.value).length) return;
    const mensaje = resumenDeDeMas(grupo, suya.persona);
    if (!(await avisos.confirmar({ titulo: 'Pedir la devolución', mensaje }))) return;
    if (!(await enviar(() => apiEmbargos.solicitarDevolucionDeMas(suya.descuentoId, datosDeDeMas(actual))))) return;
    avisos.exito('Devolución solicitada: todavía no se devuelve; la autoriza otra persona.', ENLACE_A_LA_BANDEJA);
    edicion.value = null;
    await despues();
  }

  const cancelar = (): void => void (edicion.value = null);
  return { edicion, errores, enviando, empezar, solicitar, cancelar };
}

/** Lo retenido de más de una orden: verlo y pedir que se le devuelva a la persona. */
export function usarRetenidoDeMas({ alCambiar }: { alCambiar?: () => Promise<void> } = {}) {
  const orden = ref<OrdenConDeMas | null>(null);
  const { medido, cargando, cargar } = usarMedicion(orden);
  const solicitud = usarSolicitud(orden, async () => {
    await cargar();
    await alCambiar?.();
  });

  async function abrir(nueva: OrdenConDeMas): Promise<void> {
    orden.value = nueva;
    medido.value = null;
    solicitud.cancelar();
    await cargar();
  }

  const cerrar = (): void => {
    orden.value = null;
    medido.value = null;
    solicitud.cancelar();
  };
  return { orden, medido, cargando, ...usarVista(medido, orden), ...solicitud, cargar, abrir, cerrar };
}
