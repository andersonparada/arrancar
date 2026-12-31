import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiNotasRechazadas, type DecisionEscrita, type NotaRechazada } from '../../servicios/notas-rechazadas.api';
import { usarEsperaDeLaAnulacion } from '../factura-electronica/usar-espera-de-la-anulacion';
import { conAutorizacion, usarAutorizacion, type Autorizacion } from '../usar-autorizacion';
import { confirmacionDeEmitirOtra } from './nota-rechazada';

export interface VentaDeLasNotas {
  id: string;
  cajaId: string;
}

/** Quitar un cobro lo autoriza otra persona cuando el servidor lo dice. */
function decidirConAutorizacion(
  autorizacion: Autorizacion,
  { venta, nota, escrita }: { venta: VentaDeLasNotas; nota: NotaRechazada; escrita: DecisionEscrita },
) {
  return conAutorizacion(
    (autorizacionId) =>
      apiNotasRechazadas.decidir(venta.id, nota, { ...escrita, ...(autorizacionId && { autorizacionId }) }),
    () =>
      autorizacion.pedir({
        ...{ cajaId: venta.cajaId, accion: 'rebajar_venta', monto: nota.total },
        rebajaDeVenta: { ventaId: venta.id },
        resumen: `dejar sin efecto un cobro de ${formatearMonto(nota.total)}`,
      }),
  );
}

/** La ventana de la decisión sobre la nota elegida. */
function usarDecision(venta: VentaDeLasNotas, alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const autorizacion = usarAutorizacion();
  const formulario = usarFormulario();
  const elegida = ref<NotaRechazada | null>(null);

  async function decidir(escrita: DecisionEscrita): Promise<void> {
    const nota = elegida.value;
    if (!nota) return;
    const hecha = await formulario.enviar(async () => {
      await decidirConAutorizacion(autorizacion, { venta, nota, escrita });
      avisos.exito('Decisión anotada.');
    });
    if (hecha) elegida.value = null;
    // También si no salió: otra persona pudo atenderla mientras tanto.
    await alCambiar();
  }

  return { autorizacion, elegida, decidir, enviando: formulario.enviando, errores: formulario.errores };
}

/** La lista, que se relee sola mientras se espera al certificador. */
function usarListaDeRechazadas(ventaId: string, alCambiar: () => Promise<void>) {
  const { datos, cargar } = usarCarga<NotaRechazada[]>(
    () => apiNotasRechazadas.deLaVenta(ventaId),
    [],
    'No se pudieron leer las notas que la SAT rechazó.',
  );
  const esperando = computed(() => datos.value.some((nota) => nota.enTramite));
  usarEsperaDeLaAnulacion(() => esperando.value, cargar);
  watch(esperando, (ahora, antes) => {
    if (antes && !ahora) void alCambiar();
  });
  const releer = async () => {
    await cargar();
    await alCambiar();
  };
  return { datos, releer };
}

/** Las notas rechazadas de una venta; `alCambiar` vuelve a leer la venta. */
export function usarNotasRechazadas(venta: VentaDeLasNotas, alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();
  const { datos, releer } = usarListaDeRechazadas(venta.id, alCambiar);

  async function emitirOtra(nota: NotaRechazada): Promise<void> {
    if (!(await avisos.confirmar(confirmacionDeEmitirOtra(nota)))) return;
    await formulario.enviar(async () => {
      await apiNotasRechazadas.emitirOtra(venta.id, nota);
      avisos.exito('Nota pedida de nuevo.');
    });
    await releer();
  }

  return { datos, emitirOtra, emitiendo: formulario.enviando, decision: usarDecision(venta, releer) };
}
