import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiPorDescargar,
  type EstadoPorDescargar,
  type LineaPorDescargar,
  type PedidoDeLinea,
  type PorDescargar,
  type ResultadoDeLinea,
} from '../../servicios/por-descargar.api';
import {
  errorDeCada,
  impedimento,
  lineasPorEnvio,
  lotePropuesto,
  loteVencidoDe,
  pedidoDe,
  resumenDeEnvio,
  resumenDeResultados,
} from './logica-por-descargar';
import { usarAutorizacionDeVencido } from './usar-autorizacion-de-vencido';

const VACIO: PorDescargar = { hoy: '', loteVencido: 'bloquear', lineas: [], hayMas: false };
const NO_CARGO = 'No se pudo cargar la bandeja. Revise la conexión e intente de nuevo.';

/** La pestaña elegida y sus líneas. */
function usarLista() {
  const estado = ref<EstadoPorDescargar>('pendiente');
  const carga = usarCarga(() => apiPorDescargar.listar(estado.value), VACIO, NO_CARGO);
  watch(estado, () => ((carga.datos.value = VACIO), void carga.cargar()));
  return { estado, ...carga };
}

/** Qué líneas están marcadas y con qué lote; al recargar se propone el lote y se conserva lo que sigue ahí. */
function usarEleccion(lista: ReturnType<typeof usarLista>) {
  const lotes = ref<Record<string, string | null>>({});
  const marcadas = ref<string[]>([]);
  watch(lista.datos, ({ lineas }) => {
    lotes.value = Object.fromEntries(
      lineas.map((linea) => {
        const anterior = lotes.value[linea.lineaId];
        const sigue = linea.lotes.some((lote) => lote.id === anterior);
        return [linea.lineaId, sigue ? anterior! : lotePropuesto(linea)];
      }),
    );
    marcadas.value = marcadas.value.filter((id) => lineas.some((linea) => linea.lineaId === id));
  });
  const listas = computed(() =>
    lista.datos.value.lineas.filter((l) => !impedimento(l, lotes.value[l.lineaId] ?? null)),
  );
  const elegidas = computed(() => listas.value.filter((l) => marcadas.value.includes(l.lineaId)));
  return { lotes, marcadas, listas, elegidas };
}

type Eleccion = ReturnType<typeof usarEleccion>;

/** Los pedidos de lo elegido; por cada lote vencido pide la autorización, y la línea sin ella se queda fuera. */
async function armarPedidos(
  eleccion: Eleccion,
  autorizacion: ReturnType<typeof usarAutorizacionDeVencido>,
): Promise<PedidoDeLinea[]> {
  const pedidos: PedidoDeLinea[] = [];
  for (const linea of eleccion.elegidas.value) {
    const loteId = linea.manejaLotes ? (eleccion.lotes.value[linea.lineaId] ?? null) : null;
    if (!loteVencidoDe(linea, loteId)) pedidos.push(pedidoDe(linea.lineaId, loteId));
    else {
      const autorizado = await autorizacion.pedir(linea);
      if (autorizado) pedidos.push({ ...pedidoDe(linea.lineaId, loteId), ...autorizado });
    }
  }
  return pedidos;
}

function confirmarEnvio(elegidas: LineaPorDescargar[], lotes: Record<string, string | null>): Promise<boolean> {
  const vencidas = elegidas.filter((l) => loteVencidoDe(l, lotes[l.lineaId] ?? null)).length;
  return usarAvisos().confirmar({
    titulo: 'Descargar del inventario',
    mensaje: resumenDeEnvio(elegidas.length, vencidas),
    textoConfirmar: 'Descargar',
  });
}

/** Manda lo elegido y deja a la vista por qué no salió cada línea que falló. */
function usarDescarga(lista: ReturnType<typeof usarLista>, eleccion: Eleccion) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();
  const autorizacion = usarAutorizacionDeVencido();
  const errores = ref<Record<string, string>>({});

  async function descargar(): Promise<void> {
    if (!(await confirmarEnvio(eleccion.elegidas.value, eleccion.lotes.value))) return;
    const pedidos = await armarPedidos(eleccion, autorizacion);
    if (pedidos.length === 0) return;
    const resultados: ResultadoDeLinea[] = [];
    await enviar(async () => {
      for (const tanda of lineasPorEnvio(pedidos)) resultados.push(...(await apiPorDescargar.descargar(tanda)));
    });
    errores.value = errorDeCada(resultados);
    const { texto, conFallas } = resumenDeResultados(resultados);
    if (resultados.length > 0) (conFallas ? avisos.info : avisos.exito)(texto);
    eleccion.marcadas.value = [];
    await lista.cargar();
  }

  return { enviando, errores, descargar, autorizacion };
}

/** La pantalla «Por descargar». */
export function usarPorDescargar() {
  const lista = usarLista();
  const eleccion = usarEleccion(lista);
  return { ...lista, ...eleccion, ...usarDescarga(lista, eleccion) };
}
