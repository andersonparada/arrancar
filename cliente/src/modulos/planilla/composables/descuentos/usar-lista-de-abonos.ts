import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiDescuentos, type Abono } from '../../servicios/descuentos.api';
import { ordenarAbonos, type EdicionDeAbono } from './abono-de-descuento';

/** Los abonos del descuento de la ventana y el descuento al día (el saldo cambia con cada abono). */
export function usarListaDeAbonos(edicion: Ref<EdicionDeAbono>) {
  const avisos = usarAvisos();
  const abonos = ref<Abono[]>([]);
  const cargando = ref(false);

  async function traer(id: string): Promise<void> {
    const [lista, actual] = await Promise.all([apiDescuentos.listarAbonos(id), apiDescuentos.obtener(id)]);
    // Si la ventana se cerró (o se abrió otra) mientras cargaba, no se escribe sobre ella.
    if (!edicion.value.abierta || edicion.value.descuento?.id !== id) return;
    abonos.value = ordenarAbonos(lista);
    edicion.value.descuento = actual;
  }

  async function cargar(): Promise<void> {
    const descuento = edicion.value.descuento;
    if (!descuento) return;
    cargando.value = true;
    try {
      await traer(descuento.id);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar los abonos.');
    } finally {
      cargando.value = false;
    }
  }
  return { abonos, cargando, cargar };
}
