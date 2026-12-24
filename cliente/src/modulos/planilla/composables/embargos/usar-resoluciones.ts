import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiDescuentos, type Descuento } from '../../servicios/descuentos.api';
import { apiEmbargos, type ResumenDeResoluciones } from '../../servicios/embargos.api';
import { camposDeLaClase } from '../descuentos/campos-de-la-clase';
import { NOMBRES_DE_CLASE } from '../descuentos/textos-de-descuentos';
import { usarAnulacionDeResolucion } from './usar-anulacion-de-resolucion';
import { usarDevolucion } from './usar-devolucion';
import { usarRegistroDeResolucion } from './usar-registro-de-resolucion';

export interface VentanaDeLaOrden {
  abierta: boolean;
  descuento: Descuento | null;
  persona: string;
}

interface Contexto {
  nombreDe: (trabajadorId: string) => string;
  /** La lista de resoluciones cambió: quien tenga la orden abierta en otra ventana la vuelve a traer. */
  alCambiar: () => Promise<void>;
}

const cerrada = (): VentanaDeLaOrden => ({ abierta: false, descuento: null, persona: '' });

/** Las otras órdenes de embargo de la persona, para decir cuáles nombra la resolución. */
const otrasOrdenesDe = async ({ id, trabajadorId }: Descuento) =>
  (await apiDescuentos.listar({ trabajadorId }))
    .filter((otra) => otra.id !== id && otra.estado !== 'anulado' && camposDeLaClase(otra.clase).esEmbargo)
    .map((otra) => ({ id: otra.id, texto: `${NOMBRES_DE_CLASE[otra.clase]} · expediente ${otra.expediente ?? '—'}` }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

/** Lo que se trae de la orden de la ventana. */
function usarDatosDeLaOrden(ventana: { value: VentanaDeLaOrden }) {
  const avisos = usarAvisos();
  const resumen = ref<ResumenDeResoluciones | null>(null);
  const otras = ref<{ id: string; texto: string }[]>([]);
  const cargando = ref(false);

  async function cargar(): Promise<void> {
    const descuento = ventana.value.descuento;
    if (!descuento) return;
    cargando.value = true;
    try {
      const [traido, ordenes] = await Promise.all([apiEmbargos.resoluciones(descuento.id), otrasOrdenesDe(descuento)]);
      // Si se cerró o se abrió otra mientras cargaba, no se escribe sobre ella.
      if (ventana.value.descuento?.id !== descuento.id) return;
      resumen.value = traido;
      otras.value = ordenes;
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar las resoluciones.');
    } finally {
      cargando.value = false;
    }
  }
  const limpiar = (): void => void ([resumen.value, otras.value] = [null, []]);
  return { resumen, otras, cargando, cargar, limpiar };
}

/** Las resoluciones de una orden de embargo: verlas, registrar una, anularla y pedir la devolución. */
export function usarResoluciones({ nombreDe, alCambiar }: Contexto) {
  const ventana = ref<VentanaDeLaOrden>(cerrada());
  const datos = usarDatosDeLaOrden(ventana);
  const despues = async (): Promise<void> => {
    await datos.cargar();
    devolucion.reiniciar();
    await alCambiar();
  };
  const partes = { ventana, resumen: datos.resumen, despues };
  const registro = usarRegistroDeResolucion(partes);
  const anulacion = usarAnulacionDeResolucion(partes);
  const devolucion = usarDevolucion(partes);

  async function abrir(descuento: Descuento): Promise<void> {
    datos.limpiar();
    registro.cancelar();
    anulacion.cancelar();
    ventana.value = { abierta: true, descuento, persona: nombreDe(descuento.trabajadorId) || 'la persona' };
    await datos.cargar();
    devolucion.reiniciar();
  }

  const cerrar = () => (ventana.value = cerrada());
  return { ventana, ...datos, registro, anulacion, devolucion, abrir, cerrar };
}
