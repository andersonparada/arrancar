import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiDescuentos, type Descuento, type DescuentoConAdvertencias } from '../../servicios/descuentos.api';
import { mostrarAdvertencias } from './avisos-de-descuentos';
import {
  filasDeCondonaciones,
  resumenDeAnulacionDeCondonacion,
  type FilaDeCondonacion,
} from './condonaciones-de-descuento';
import { usarAnulacionDeAbono } from './usar-anulacion-de-abono';

interface Contexto {
  nombreDe: (trabajadorId: string) => string;
  recargar: () => Promise<void>;
}

interface Ventana {
  abierta: boolean;
  descuento: Descuento | null;
  persona: string;
}

const cerrada = (): Ventana => ({ abierta: false, descuento: null, persona: '' });

/** Trae las condonaciones del descuento abierto, sin escribir sobre otra ventana si se cambió mientras cargaba. */
function usarLista(ventana: Ref<Ventana>) {
  const avisos = usarAvisos();
  const filas = ref<FilaDeCondonacion[]>([]);
  const cargando = ref(false);

  async function cargar(): Promise<void> {
    const id = ventana.value.descuento?.id;
    if (!id) return;
    cargando.value = true;
    try {
      const lista = await apiDescuentos.listarCondonaciones(id);
      if (ventana.value.descuento?.id === id) filas.value = filasDeCondonaciones(lista);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar las condonaciones.');
    } finally {
      cargando.value = false;
    }
  }
  return { filas, cargando, cargar };
}

/** Anular pide motivo y, antes de enviar, confirmar lo que va a pasar. */
function usarAnulacion(
  ventana: Ref<Ventana>,
  elegida: () => FilaDeCondonacion | undefined,
  despues: () => Promise<void>,
) {
  const avisos = usarAvisos();
  return usarAnulacionDeAbono<DescuentoConAdvertencias>({
    edicion: ventana,
    confirmar: async () => {
      const fila = elegida();
      if (!fila) return false;
      const mensaje = resumenDeAnulacionDeCondonacion(fila, ventana.value.persona);
      return avisos.confirmar({ titulo: 'Anular la condonación', mensaje, textoConfirmar: 'Anular condonación' });
    },
    anularEnElServidor: (descuentoId, id, motivo) => apiDescuentos.anularCondonacion(descuentoId, id, motivo),
    alTerminar: async (respuesta) => {
      avisos.exito('Condonación anulada: la deuda se reabrió.');
      mostrarAdvertencias(avisos, respuesta?.advertencias);
      await despues();
    },
  });
}

/** Lo perdonado de un descuento: ver la lista y anular una condonación registrada por error. */
export function usarCondonaciones({ nombreDe, recargar }: Contexto) {
  const ventana = ref<Ventana>(cerrada());
  const lista = usarLista(ventana);
  const elegida = () => lista.filas.value.find((fila) => fila.id === anulacion.anulando.value);
  const despues = async (): Promise<void> => void (await Promise.all([recargar(), lista.cargar()]));
  const anulacion = usarAnulacion(ventana, elegida, despues);

  async function abrir(descuento: Descuento): Promise<void> {
    anulacion.cancelar();
    lista.filas.value = [];
    const persona = nombreDe(descuento.trabajadorId) || 'la persona';
    ventana.value = { abierta: true, descuento, persona };
    await lista.cargar();
  }
  return { ventana, ...lista, anulacion, abrir, cerrar: () => (ventana.value = cerrada()) };
}
