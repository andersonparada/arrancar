import { computed, ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDteEmitidos, type DteEmitido } from '../../servicios/dte-emitidos.api';
import {
  clientesNuevosDelLote,
  clientesNuevosParaEnviar,
  edicionInicial,
  hayProblemas,
  type EdicionPorNit,
} from './datos-de-clientes-nuevos';
import { MAXIMO_POR_REGISTRO, resumenDeLaSeleccion, tieneClienteNuevo, tituloDeLaFila } from './datos-de-la-bandeja';
import { seRegistraSegunLaSat } from './criterio-de-registro';
import { registrarPorTandas, textoDelAvance, type CorteDeTandas } from './registrar-por-tandas';
import { separarResultados } from './resultados-del-registro';
import { usarPreguntasDeLaBandeja } from './usar-preguntas-de-la-bandeja';

/** Lo que pasó al registrar: lo registrado, lo que quedó pendiente con su error y, si el envío se cortó, dónde. */
export type ResultadoDelRegistro = ReturnType<typeof separarResultados> & { corte: CorteDeTandas | null };

/** Las filas que la ventana puede enviar: sin las anuladas en la SAT y sin las de un cliente que no se puede crear. */
export function filasPorRegistrar(filas: readonly DteEmitido[], puedeCrearClientes: boolean): DteEmitido[] {
  return filas.filter(
    (fila) => seRegistraSegunLaSat(fila.estadoSat) && (puedeCrearClientes || !tieneClienteNuevo(fila)),
  );
}

/** Lo que se registraría de las filas de la ventana y cuántas se dejan fuera por falta de permiso de clientes. */
function usarLoQueSeRegistra(filas: Ref<DteEmitido[]>, puedeCrearClientes: () => boolean) {
  const aRegistrar = computed(() => filasPorRegistrar(filas.value, puedeCrearClientes()));
  const sinPermisoDeClientes = computed(
    () => filas.value.filter((fila) => seRegistraSegunLaSat(fila.estadoSat)).length - aRegistrar.value.length,
  );
  return { aRegistrar, sinPermisoDeClientes, resumen: computed(() => resumenDeLaSeleccion(aRegistrar.value)) };
}

/** La ventana abierta con las filas marcadas, lo escrito de los clientes nuevos y, al final, el resultado. */
function usarVentanaDeRegistro(puedeCrearClientes: () => boolean) {
  const estado = {
    filas: ref<DteEmitido[]>([]),
    abierta: ref(false),
    resultado: ref<ResultadoDelRegistro | null>(null),
    /** Cuántas de las marcadas no caben en esta ventana: siguen marcadas para la siguiente. */
    sinIncluir: ref(0),
    clientes: ref<EdicionPorNit>({}),
    mostrarProblemas: ref(false),
  };
  const deLoQueSeRegistra = usarLoQueSeRegistra(estado.filas, puedeCrearClientes);

  function abrir(marcadas: DteEmitido[]): void {
    estado.filas.value = marcadas.slice(0, MAXIMO_POR_REGISTRO);
    estado.sinIncluir.value = marcadas.length - estado.filas.value.length;
    estado.resultado.value = null;
    estado.mostrarProblemas.value = false;
    estado.clientes.value = edicionInicial(deLoQueSeRegistra.resumen.value.clientesNuevos, {});
    estado.abierta.value = true;
  }

  return { ...estado, ...deLoQueSeRegistra, abrir, cerrar: () => (estado.abierta.value = false) };
}

type Ventana = ReturnType<typeof usarVentanaDeRegistro>;

/** Los ids que ya no se deben volver a registrar: lo registrado y lo de la tanda que se cortó. */
const idsPorSoltar = ({ registradas, corte }: ResultadoDelRegistro): string[] => [
  ...registradas.map(({ id }) => id),
  ...(corte?.deLaTandaQueFallo ?? []),
];

/** La solicitud de esas filas, con lo confirmado de sus clientes nuevos. */
function peticionDe(ventana: Ventana, ids: string[]) {
  const pedidos = clientesNuevosParaEnviar(ventana.clientes.value);
  return { ids, clientesNuevos: clientesNuevosDelLote(pedidos, ventana.aRegistrar.value, ids) };
}

/** Envía las filas en tandas de 100, con lo que el usuario confirmó de los clientes nuevos. */
function enviarLoAceptado(ventana: Ventana, alAvanzar: (texto: string) => void) {
  const ids = ventana.aRegistrar.value.map(({ id }) => id);
  const enviarTanda = async (lote: string[]) => (await apiDteEmitidos.registrar(peticionDe(ventana, lote))).resultados;
  return registrarPorTandas(ids, enviarTanda, (avance) => alAvanzar(textoDelAvance(avance)));
}

/** «Contestar» las filas que pueden ser de una venta ya anotada. */
const usarContestadas = (ventana: Ventana, alTerminar: (ids: string[]) => unknown) =>
  usarPreguntasDeLaBandeja({
    filas: ventana.filas,
    resultado: ventana.resultado,
    peticionDe: (id) => peticionDe(ventana, [id]),
    alRegistrar: (id) => alTerminar([id]),
  });

/**
 * La ventana «Registrar»: primero el resumen de lo marcado, con los clientes que se crearán; luego los resultados fila
 * por fila. Las filas que fallan quedan pendientes y no frenan a las demás. Se envía en tandas de 100 con avance visible.
 */
export function usarRegistroDeFilas(alTerminar: (ids: string[]) => unknown) {
  const { enviando, enviar } = usarFormulario();
  const puedeCrearClientes = usarSesion().puede('clientes.crear');
  const ventana = usarVentanaDeRegistro(() => puedeCrearClientes);
  const avance = ref<string | null>(null);

  async function registrar(): Promise<void> {
    if (hayProblemas(ventana.clientes.value)) {
      ventana.mostrarProblemas.value = true;
      return;
    }
    await enviar(async () => {
      const { resultados, corte } = await enviarLoAceptado(ventana, (texto) => (avance.value = texto));
      ventana.resultado.value = { ...separarResultados(resultados), corte };
    });
    avance.value = null;
    if (ventana.resultado.value) await alTerminar(idsPorSoltar(ventana.resultado.value));
  }

  const titulos = computed(() => new Map(ventana.filas.value.map((fila) => [fila.id, tituloDeLaFila(fila)])));
  const contestadas = usarContestadas(ventana, alTerminar);
  return { ...ventana, ...contestadas, enviando, avance, titulos, puedeCrearClientes, registrar };
}
