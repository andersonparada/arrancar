import { computed, ref } from 'vue';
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

/** La constancia para firmar y la marca de la hoja archivada de la devolución que se está viendo. */
export function usarPapelesDeDevolucion(id: () => string, alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const hoja = ref<ConstanciaDeDevolucion | null>(null);

  const { ocupado, intentar } = usarUnoALaVez();

  const abrir = () =>
    intentar(async () => {
      hoja.value = await apiSaldos.constanciaDeDevolucion(id());
    }, 'No se pudo traer la constancia.');

  const marcar = ({ hojaArchivadaEn }: Devolucion) =>
    intentar(async () => {
      await apiSaldos.marcarHojaArchivada(id(), !hojaArchivadaEn);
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
