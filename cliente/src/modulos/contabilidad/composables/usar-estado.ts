import { computed, onMounted, ref, type Ref } from 'vue';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import type { EncabezadoDeEstado } from '../servicios/estados.api';
import {
  errorDeLosFiltros,
  fechaLocal,
  filtrosIniciales,
  lineasDeImpresion,
  type DefinicionDeEstado,
  type FiltrosDeEstado,
} from './estados-de-pantalla';

type Resultado<T> = { estado: T; error: null } | { estado: null; error: string };

/** Pide el estado y devuelve lo que llegó o el mensaje del servidor. */
async function resolver<T>(pedir: () => Promise<T>): Promise<Resultado<T>> {
  try {
    return { estado: await pedir(), error: null };
  } catch (fallo) {
    return { estado: null, error: fallo instanceof Error ? fallo.message : 'No se pudo armar el estado.' };
  }
}

/**
 * Pide el estado con los filtros de ahora y guarda el último que llegó: si dos pedidos se cruzan, gana el más reciente.
 * Con filtros incompletos no pide nada y vacía lo que se veía, para no mostrar un estado de otro período.
 */
function usarPedidoDeEstado<T>(
  filtros: Ref<FiltrosDeEstado>,
  falta: Ref<string | null>,
  pedir: (filtros: FiltrosDeEstado) => Promise<T>,
) {
  const estado = ref<T | null>(null) as Ref<T | null>;
  const cargando = ref(false);
  const error = ref<string | null>(null);
  const filtrosDelEstado = ref<FiltrosDeEstado>(filtros.value);
  let pedido = 0;

  async function consultar(): Promise<void> {
    const numero = ++pedido;
    const pedidos = { ...filtros.value };
    error.value = null;
    cargando.value = !falta.value;
    if (falta.value) return void (estado.value = null);
    const resultado = await resolver(() => pedir(pedidos));
    if (numero !== pedido) return;
    estado.value = resultado.estado;
    error.value = resultado.error;
    if (resultado.estado) filtrosDelEstado.value = pedidos;
    cargando.value = false;
  }

  return { estado, cargando, error, filtrosDelEstado, consultar };
}

/** Un estado financiero: filtros, pedido cada vez que cambian (ya válidos), líneas de impresión y todo lo que pide `MarcoDeEstado`. */
export function usarEstado<T extends EncabezadoDeEstado>(
  definicion: DefinicionDeEstado,
  pedir: (filtros: FiltrosDeEstado) => Promise<T>,
) {
  const filtros = ref<FiltrosDeEstado>(filtrosIniciales(fechaLocal(new Date())));
  const falta = computed(() => errorDeLosFiltros(definicion.filtro, filtros.value));
  const pedido = usarPedidoDeEstado(filtros, falta, pedir);
  const lineas = computed(() =>
    lineasDeImpresion(definicion.filtro, pedido.filtrosDelEstado.value, pedido.estado.value?.rotulo ?? null),
  );
  onMounted(pedido.consultar);
  alDejarDeEscribir(filtros, pedido.consultar);

  /** Todo lo que `MarcoDeEstado` pide (menos los filtros, que van en `v-model`). */
  const marco = computed(() => ({
    definicion,
    estado: pedido.estado.value,
    cargando: pedido.cargando.value,
    error: pedido.error.value,
    errorDeLosFiltros: falta.value,
    lineasParaImprimir: lineas.value,
  }));

  /** Los filtros del estado que se está viendo: con ellos se exporta. */
  const consultados = pedido.filtrosDelEstado;
  const imprimir = () => window.print();
  return { filtros, consultados, estado: pedido.estado, marco, consultar: pedido.consultar, imprimir };
}
