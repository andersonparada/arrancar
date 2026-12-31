import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { crearErrores, usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiPorDescargar,
  type CambioDeIngrediente,
  type EstadoPorDescargar,
  type LineaPorDescargar,
  type PedidoDeLinea,
  type PorDescargar,
  type ResultadoDeLinea,
} from '../../servicios/por-descargar.api';
import {
  avisoDelCambio,
  errorDeCada,
  impedimento,
  lineasPorEnvio,
  pedidoDe,
  resumenDeEnvio,
  resumenDeResultados,
} from './logica-por-descargar';
import { repartoPropuesto, tomasDe, vencidosDe, type Reparto } from './reparto-de-lotes';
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

/** Lo que ya estaba escrito se conserva mientras sus lotes sigan ahí; si no, se propone de nuevo. */
function repartoDe(linea: LineaPorDescargar, anterior: Reparto | undefined): Reparto {
  const sigue = anterior && Object.keys(anterior).every((id) => linea.lotes.some((lote) => lote.id === id));
  return sigue && Object.keys(anterior).length > 0 ? anterior : repartoPropuesto(linea);
}

/** Qué líneas están marcadas y de qué lotes sale cada una. */
function usarEleccion(lista: ReturnType<typeof usarLista>) {
  const repartos = ref<Record<string, Reparto>>({});
  const marcadas = ref<string[]>([]);
  watch(lista.datos, ({ lineas }) => {
    repartos.value = Object.fromEntries(
      lineas.map((linea) => [linea.lineaId, repartoDe(linea, repartos.value[linea.lineaId])]),
    );
    marcadas.value = marcadas.value.filter((id) => lineas.some((linea) => linea.lineaId === id));
  });
  const listas = computed(() =>
    lista.datos.value.lineas.filter((l) => !impedimento(l, repartos.value[l.lineaId] ?? {})),
  );
  const elegidas = computed(() => listas.value.filter((l) => marcadas.value.includes(l.lineaId)));
  return { repartos, marcadas, listas, elegidas };
}

type Eleccion = ReturnType<typeof usarEleccion>;

/** Los pedidos de lo elegido; por cada lote vencido pide la autorización, y la línea sin ella se queda fuera. */
async function armarPedidos(
  eleccion: Eleccion,
  autorizacion: ReturnType<typeof usarAutorizacionDeVencido>,
): Promise<PedidoDeLinea[]> {
  const pedidos: PedidoDeLinea[] = [];
  for (const linea of eleccion.elegidas.value) {
    const reparto = eleccion.repartos.value[linea.lineaId] ?? {};
    if (vencidosDe(linea, reparto).length === 0) pedidos.push(pedidoDe(linea, reparto));
    else {
      const autorizado = await autorizacion.pedir(linea, tomasDe(reparto));
      if (autorizado) pedidos.push({ ...pedidoDe(linea, reparto), ...autorizado });
    }
  }
  return pedidos;
}

function confirmarEnvio(elegidas: LineaPorDescargar[], repartos: Record<string, Reparto>): Promise<boolean> {
  const vencidas = elegidas.filter((l) => vencidosDe(l, repartos[l.lineaId] ?? {}).length > 0).length;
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
  const errores = crearErrores();

  async function descargar(): Promise<void> {
    if (!(await confirmarEnvio(eleccion.elegidas.value, eleccion.repartos.value))) return;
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

/** Cambia lo que lleva una línea y vuelve a traer la bandeja con lo que hay del nuevo. */
function usarCambioDeIngrediente(lista: ReturnType<typeof usarLista>) {
  const avisos = usarAvisos();
  const { enviando: cambiando, enviar } = usarFormulario();

  async function cambiarIngrediente(lineaId: string, cambio: CambioDeIngrediente): Promise<void> {
    // Un doble toque mandaría el cambio dos veces y el segundo se vería como error.
    if (cambiando.value) return;
    const cambiado = await enviar(async () => void (await apiPorDescargar.cambiarIngrediente(lineaId, cambio)));
    if (!cambiado) return;
    await lista.cargar();
    avisos.exito(avisoDelCambio(lista.datos.value.lineas.find((linea) => linea.lineaId === lineaId)));
  }

  return { cambiando, cambiarIngrediente };
}

/** La pantalla «Por descargar». */
export function usarPorDescargar() {
  const lista = usarLista();
  const eleccion = usarEleccion(lista);
  return { ...lista, ...eleccion, ...usarDescarga(lista, eleccion), ...usarCambioDeIngrediente(lista) };
}
