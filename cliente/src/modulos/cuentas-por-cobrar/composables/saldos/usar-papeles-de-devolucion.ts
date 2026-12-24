import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiSaldos } from '../../servicios/saldos.api';
import type { ConstanciaDeDevolucion, Devolucion } from '../../servicios/tipos-de-saldos';

/** Hace una cosa a la vez y avisa si falla. */
function usarUnoALaVez() {
  const avisos = usarAvisos();
  const ocupado = ref(false);
  async function intentar(accion: () => Promise<void>, fallo: string): Promise<void> {
    if (ocupado.value) return;
    ocupado.value = true;
    try {
      await accion();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : fallo);
    } finally {
      ocupado.value = false;
    }
  }
  return { ocupado, intentar };
}

/**
 * La hoja abierta es una copia del servidor, que decide si dice ANULADA: se descarta cuando cambia la devolución o su
 * estado, también la que venga en camino.
 */
function usarConstancia(devolucion: () => Pick<Devolucion, 'id' | 'estado'>) {
  const hoja = ref<ConstanciaDeDevolucion | null>(null);
  const version = computed(() => `${devolucion().id}:${devolucion().estado}`);
  watch(version, () => (hoja.value = null));

  async function traer(): Promise<void> {
    const pedida = version.value;
    const recibida = await apiSaldos.constanciaDeDevolucion(devolucion().id);
    if (pedida === version.value) hoja.value = recibida;
  }

  return { hoja, traer };
}

/** La constancia para firmar y la marca de la hoja archivada de la devolución que se está viendo. */
export function usarPapelesDeDevolucion(
  devolucion: () => Pick<Devolucion, 'id' | 'estado'>,
  alCambiar: () => Promise<void>,
) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const { hoja, traer } = usarConstancia(devolucion);

  const { ocupado, intentar } = usarUnoALaVez();

  const abrir = () => intentar(traer, 'No se pudo traer la constancia.');

  const marcar = ({ hojaArchivadaEn }: Devolucion) =>
    intentar(async () => {
      await apiSaldos.marcarHojaArchivada(devolucion().id, !hojaArchivadaEn);
      avisos.exito(hojaArchivadaEn ? 'Se quitó la marca.' : 'Hoja firmada anotada como archivada.');
      await alCambiar();
    }, 'No se pudo anotar la hoja.');

  return {
    hoja,
    ocupado,
    empresa: computed(() => sesion.empresa?.nombre ?? ''),
    abrir,
    marcar,
    cerrar: () => (hoja.value = null),
    imprimir: () => window.print(),
  };
}
