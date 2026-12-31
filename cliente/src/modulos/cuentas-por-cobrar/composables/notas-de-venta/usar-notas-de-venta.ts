import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { abrirArchivo, guardarArchivo } from '@/modulos/core/utilidades/archivos';
import type { TipoDeArchivo } from '../../servicios/factura-electronica.api';
import {
  apiNotasDeVenta,
  type NotaDeVenta,
  type NotaPedida,
  type NotasDeLaVenta,
} from '../../servicios/notas-de-venta.api';
import { usarDescarte } from '../factura-electronica/usar-descarte';
import { usarEsperaDeLaAnulacion } from '../factura-electronica/usar-espera-de-la-anulacion';
import { confirmacionDeLaNota, hayNotaEnEspera } from './nota-de-venta';

/** El PDF o el XML de una nota certificada. */
function usarArchivosDeNotas(ventaId: string) {
  const avisos = usarAvisos();
  const notaEnCurso = ref<string | null>(null);

  async function bajar(notaId: string, tipo: TipoDeArchivo): Promise<void> {
    notaEnCurso.value = `${notaId}:${tipo}`;
    try {
      const archivo = await apiNotasDeVenta.descargar(ventaId, notaId, tipo);
      await (tipo === 'pdf' ? abrirArchivo : guardarArchivo)(archivo);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo abrir la nota.');
    } finally {
      notaEnCurso.value = null;
    }
  }

  return { notaEnCurso, bajar };
}

/** Revisar en el servidor, confirmar el resumen y pedir. */
function usarPeticionDeNota(ventaId: string, alPedir: () => Promise<void>) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();
  const abierta = ref(false);

  async function revisarYPedir(nota: NotaPedida): Promise<void> {
    const revision = await apiNotasDeVenta.revisar(ventaId, nota);
    if (!(await avisos.confirmar(confirmacionDeLaNota(nota, revision)))) return;
    // Si se pierde la respuesta, la nota pudo quedar pedida: se releen antes de dejar pedirla otra vez.
    const { repetida } = await apiNotasDeVenta.pedir(ventaId, nota).catch(async (error: unknown) => {
      await alPedir();
      throw error;
    });
    abierta.value = false;
    avisos.exito(
      repetida
        ? 'Esa nota ya se había pedido: no se pidió otra.'
        : 'Nota pedida. Nada cambia hasta que la SAT la certifique.',
    );
    await alPedir();
  }

  const pedir = (nota: NotaPedida) => formulario.enviar(() => revisarYPedir(nota));
  return { abierta, pedir, ...formulario };
}

/** «No la voy a repetir» sobre una nota rechazada. */
function usarDescarteDeNota(ventaId: string, alDescartar: () => Promise<void>) {
  const elegida = ref<NotaDeVenta | null>(null);
  const descarte = usarDescarte({
    descartar: ({ motivo }) => apiNotasDeVenta.descartar(ventaId, elegida.value!.id, motivo),
    alDescartar,
  });
  const descartarNota = (nota: NotaDeVenta) => {
    elegida.value = nota;
    descarte.abrir();
  };
  return { descarte, elegida, descartarNota };
}

/** Las notas de una venta certificada; `alCambiar` vuelve a leer la venta cuando una termina o se pide. */
export function usarNotasDeVenta(ventaId: string, alCambiar: () => Promise<void>) {
  const { datos, cargar } = usarCarga<NotasDeLaVenta | null>(
    () => apiNotasDeVenta.deLaVenta(ventaId),
    null,
    'No se pudieron leer las notas de la venta.',
  );
  const esperando = computed(() => hayNotaEnEspera(datos.value));
  usarEsperaDeLaAnulacion(() => esperando.value, cargar);
  watch(esperando, (ahora, antes) => {
    if (antes && !ahora) void alCambiar();
  });
  const peticion = usarPeticionDeNota(ventaId, async () => {
    await cargar();
    await alCambiar();
  });

  return { datos, cargar, peticion, ...usarDescarteDeNota(ventaId, cargar), ...usarArchivosDeNotas(ventaId) };
}
