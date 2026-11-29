import { ref, type Ref } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { normalizarCodigo } from '@/modulos/core/utilidades/lector-de-codigos';
import { apiConteos, type Conteo, type LineaDeConteo } from '../../servicios/conteos.api';
import { sinCerosFinales } from '../compartido/cantidades';
import {
  advertenciaDeLaCantidad,
  armarLectura,
  claveDeLinea,
  conLineaContada,
  errorDeLaCantidad,
  lineasDeLaEntrada,
  lineasDelCodigo,
} from './lineas-de-conteo';
import { usarEstadoDeLotes, usarLotesDeLectura } from './usar-lotes-de-lectura';

/** Lo último que se anotó, para que quien cuenta vea que quedó bien sin buscarlo en la lista. */
export interface UltimaLecturaAnotada {
  nombre: string;
  lote: string | null;
  cantidad: string;
  unidad: string;
  /** El artículo no estaba en la lista: se agregó con existencia esperada 0. */
  agregada: boolean;
}

const estabaEnLaLista = (conteo: Conteo, nueva: LineaDeConteo): boolean =>
  conteo.lineas.some((existente) => claveDeLinea(existente) === claveDeLinea(nueva));

function describirLaLectura(linea: LineaDeConteo, agregada: boolean): UltimaLecturaAnotada {
  return {
    nombre: linea.articuloNombre,
    lote: linea.loteCodigo,
    cantidad: sinCerosFinales(linea.contado),
    unidad: linea.unidadBaseNombre,
    agregada,
  };
}

/** Lo que se está leyendo: el código, las líneas que podrían ser (lotes), la elegida y la cantidad escrita. */
function usarEstadoDeLectura(limpiarErrores: () => void) {
  const codigo = ref('');
  const { leido, articulo, lotes, limpiar } = usarEstadoDeLotes();
  const candidatas = ref<LineaDeConteo[]>([]);
  const elegida = ref<LineaDeConteo | null>(null);
  const cantidad = ref('');

  function reiniciar(): void {
    codigo.value = '';
    limpiar();
    candidatas.value = [];
    elegida.value = null;
    cantidad.value = '';
    limpiarErrores();
  }

  function elegirLinea(linea: LineaDeConteo): void {
    codigo.value = linea.articuloCodigo;
    candidatas.value = [];
    lotes.value = null;
    elegida.value = linea;
    cantidad.value = sinCerosFinales(linea.contado);
    limpiarErrores();
  }

  return { codigo, leido, articulo, lotes, candidatas, elegida, cantidad, reiniciar, elegirLinea };
}

interface ContextoDeAnotacion {
  estado: ReturnType<typeof usarEstadoDeLectura>;
  ultima: Ref<UltimaLecturaAnotada | null>;
  formulario: ReturnType<typeof usarFormulario>;
}

/** El aviso de que la cantidad parece un código, la primera vez; confirmada al repetir la misma cantidad. */
function avisoSinConfirmar(estado: ReturnType<typeof usarEstadoDeLectura>, advertida: Ref<string>): string {
  const cantidad = String(estado.cantidad.value ?? '').trim();
  if (advertida.value === cantidad) return '';
  const aviso = advertenciaDeLaCantidad(cantidad, estado.leido.value);
  advertida.value = aviso ? cantidad : '';
  return aviso;
}

/** Anota lo contado de lo que se está leyendo: revisa la cantidad, la envía y deja el conteo y lo anotado al día. */
function usarAnotacion(conteo: Ref<Conteo | null>, contexto: ContextoDeAnotacion) {
  const { estado, ultima, formulario } = contexto;
  const { errores, enviar } = formulario;
  const advertida = ref('');

  async function guardar(): Promise<void> {
    const error = errorDeLaCantidad(estado.cantidad.value) || avisoSinConfirmar(estado, advertida);
    errores.value = error ? { cantidad: error } : {};
    const antes = conteo.value;
    if (error || !antes) return;
    const datos = armarLectura({ linea: estado.elegida.value, codigo: estado.codigo.value }, estado.cantidad.value);
    const salida: { resultado?: Awaited<ReturnType<typeof apiConteos.contar>> } = {};
    const aceptado = await enviar(async () => {
      salida.resultado = await apiConteos.contar(antes.id, datos);
    });
    if (!aceptado || !salida.resultado) return;
    const { linea } = salida.resultado;
    ultima.value = describirLaLectura(linea, !estabaEnLaLista(antes, linea));
    conteo.value = conLineaContada(antes, salida.resultado);
    advertida.value = '';
    estado.reiniciar();
  }

  return { guardar };
}

/** Lee un código: busca sus líneas y deja listo el lote o la cantidad. `escrito`: también vale una sola coincidencia por nombre. */
function usarLeer(
  conteo: Ref<Conteo | null>,
  estado: ReturnType<typeof usarEstadoDeLectura>,
  ayuda: ReturnType<typeof usarLotesDeLectura>,
) {
  return async (texto: string, escrito = false): Promise<void> => {
    const leido = normalizarCodigo(texto);
    if (!leido || !conteo.value) return;
    const buscar = escrito ? lineasDeLaEntrada : lineasDelCodigo;
    const halladas = buscar(conteo.value.lineas, leido);
    estado.reiniciar();
    estado.codigo.value = leido;
    estado.leido.value = leido;
    if (await ayuda.prepararLotes(halladas, leido)) return;
    if (halladas.length === 1) estado.elegirLinea(halladas[0]!);
    else estado.candidatas.value = halladas;
  };
}

/**
 * Lo que pasa al leer un código (con la cámara, un lector de mano o escribiéndolo): se busca en las líneas del
 * conteo; si hay una se pide la cantidad, si hay varias (lotes) se elige y si ninguna, el código se envía tal cual
 * para que el servidor lo busque entre los artículos (el código de barras) y lo agregue.
 */
export function usarLecturaDeConteo(conteo: Ref<Conteo | null>) {
  const formulario = usarFormulario();
  const estado = usarEstadoDeLectura(() => (formulario.errores.value = {}));
  const ultima = ref<UltimaLecturaAnotada | null>(null);
  const { guardar } = usarAnotacion(conteo, { estado, ultima, formulario });
  const ayuda = usarLotesDeLectura(conteo, estado);

  const leer = usarLeer(conteo, estado, ayuda);
  const { enviando, errores } = formulario;
  return {
    ...estado,
    ultima,
    enviando,
    errores,
    leer,
    guardar,
    abrirOtroLote: ayuda.cargarLotes,
    elegirLote: ayuda.elegirLote,
    cancelar: estado.reiniciar,
  };
}
