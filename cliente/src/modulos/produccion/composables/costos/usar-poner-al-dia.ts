import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiCostos, type LoteConCostosPendientes } from '../../servicios/costos.api';
import { loQueQueda, resumenDePuestaAlDia } from './costos-por-poner-al-dia';

/** «Poner al día», con su confirmación; al terminar, bien o mal, se vuelve a traer lo pendiente. */
export function usarPonerAlDia(pendientes: () => LoteConCostosPendientes[], alTerminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const poniendo = ref(false);

  async function mandar(): Promise<void> {
    const { lotesPendientes } = await apiCostos.ponerAlDia();
    avisos.exito('Costos puestos al día.');
    const resto = loQueQueda(lotesPendientes);
    if (resto) avisos.info(resto);
  }

  async function ponerAlDia(): Promise<void> {
    const mensaje = resumenDePuestaAlDia(pendientes());
    const confirmado = await avisos.confirmar({ titulo: '¿Poner al día?', mensaje, textoConfirmar: 'Poner al día' });
    if (!confirmado) return;
    poniendo.value = true;
    try {
      await mandar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron poner al día los costos.');
    }
    await alTerminar();
    poniendo.value = false;
  }

  return { poniendo, ponerAlDia };
}
