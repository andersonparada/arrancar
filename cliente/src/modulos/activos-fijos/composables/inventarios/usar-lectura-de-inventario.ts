import { computed, ref, watch, type Ref } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { normalizarCodigo } from '@/modulos/core/utilidades/lector-de-codigos';
import {
  apiInventarios,
  type DatosDeConteoDeActivo,
  type Inventario,
  type LineaDeInventario,
  type ResultadoDelConteo,
} from '../../servicios/inventarios.api';
import {
  avisoDeCantidadDeMas,
  conResultadoDelConteo,
  datosDeConteo,
  datosDeLecturaSinLinea,
  describirLoAnotado,
  errorDeCantidadEncontrada,
  esGrupo,
  interpretarLectura,
  lineaDeLaEntrada,
  lineaParecida,
  lineaDeLaLectura,
  type Lectura,
  type ConteoEscrito,
} from './lineas-de-inventario';

/** Lo último que se anotó, para que quien cuenta vea que quedó bien sin buscarlo en la lista. */
export interface UltimaAnotacion {
  texto: string;
  /** Una lectura que no era de la lista: quedó como sobrante y hay que mirarla. */
  esAviso: boolean;
}

/** Lo que se está leyendo: la lectura, la línea a la que apunta y lo escrito de ella. */
function usarEstadoDeLectura(limpiarErrores: () => void) {
  const lectura = ref<Lectura | null>(null);
  const linea = ref<LineaDeInventario | null>(null);
  const resultado = ref<ConteoEscrito['resultado']>('encontrado');
  const cantidad = ref('');
  const localidadId = ref<string | null>(null);

  function reiniciar(): void {
    lectura.value = null;
    linea.value = null;
    resultado.value = 'encontrado';
    cantidad.value = '';
    localidadId.value = null;
    limpiarErrores();
  }

  function elegir(elegida: LineaDeInventario, nueva: Lectura | null): void {
    reiniciar();
    lectura.value = nueva ?? { codigo: elegida.codigo, porQr: false };
    linea.value = elegida;
    cantidad.value = elegida.cantidadEncontrada === null ? '' : String(elegida.cantidadEncontrada);
  }

  return { lectura, linea, resultado, cantidad, localidadId, reiniciar, elegir };
}

type Estado = ReturnType<typeof usarEstadoDeLectura>;

/** Lo que falla de lo escrito, por campo y con cómo corregirlo. */
function erroresDeLaLectura(estado: Estado): Record<string, string> {
  const { linea, resultado, cantidad, localidadId } = estado;
  if (!linea.value) return {};
  if (resultado.value === 'en_otra_ubicacion' && !localidadId.value)
    return { localidadId: 'Elija en qué localidad la encontró.' };
  const falta = resultado.value === 'encontrado' && esGrupo(linea.value);
  const error = falta ? errorDeCantidadEncontrada(cantidad.value) : undefined;
  return error ? { cantidad: error } : {};
}

interface Contexto {
  estado: Estado;
  ultima: Ref<UltimaAnotacion | null>;
  formulario: ReturnType<typeof usarFormulario>;
}

/** Manda un conteo y, si el servidor lo acepta, deja el inventario al día, dice qué se anotó y limpia la lectura. */
function usarEnvioDeConteo(inventario: Ref<Inventario | null>, { estado, ultima, formulario }: Contexto) {
  return async function mandar(datos: DatosDeConteoDeActivo): Promise<void> {
    const antes = inventario.value;
    if (!antes) return;
    const lecturaMandada = estado.lectura.value;
    const salida: { resultado?: ResultadoDelConteo } = {};
    const aceptado = await formulario.enviar(async () => {
      salida.resultado = await apiInventarios.contar(antes.id, datos);
    });
    if (!aceptado || !salida.resultado) return;
    const hecho = salida.resultado;
    inventario.value = conResultadoDelConteo(inventario.value ?? antes, hecho);
    ultima.value =
      hecho.tipo === 'linea'
        ? { texto: describirLoAnotado(hecho.linea), esAviso: false }
        : { texto: hecho.aviso, esAviso: true };
    if (estado.lectura.value === lecturaMandada) estado.reiniciar();
  };
}

/** Anota la línea elegida (revisa lo escrito y la manda) o la lectura que no es de la lista, como sobrante. */
function usarAnotacion(inventario: Ref<Inventario | null>, contexto: Contexto) {
  const { estado, formulario } = contexto;
  const mandar = usarEnvioDeConteo(inventario, contexto);

  async function guardar(): Promise<void> {
    const { linea, lectura, resultado, cantidad, localidadId } = estado;
    if (!linea.value) return;
    formulario.errores.value = erroresDeLaLectura(estado);
    if (Object.keys(formulario.errores.value).length) return;
    const escrito = { resultado: resultado.value, cantidad: cantidad.value, localidadId: localidadId.value };
    await mandar(datosDeConteo(linea.value, { ...escrito, leidoPorQr: lectura.value?.porQr ?? false }));
  }

  const anotarComoSobrante = async (): Promise<void> => {
    if (estado.lectura.value) await mandar(datosDeLecturaSinLinea(estado.lectura.value));
  };

  return { guardar, anotarComoSobrante };
}

/** La línea de lo leído (por id o código exacto) y, solo si se escribió, la única parecida que se confirma antes de anotar. */
function buscarLinea(lineas: LineaDeInventario[], texto: string, escrito: boolean) {
  const lectura = interpretarLectura(texto);
  const exacta = escrito ? lineaDeLaEntrada(lineas, texto) : lineaDeLaLectura(lineas, lectura);
  const parecida = escrito && !exacta ? lineaParecida(lineas, texto) : null;
  return { lectura, linea: exacta ?? parecida, anotarYa: exacta !== null && !esGrupo(exacta) };
}

/** Lee un código: una pieza exacta se anota de una vez, un grupo o lo parecido esperan confirmación. */
function usarLeer(inventario: Ref<Inventario | null>, estado: Estado, guardar: () => Promise<void>) {
  return async (texto: string, escrito = false): Promise<void> => {
    const limpio = normalizarCodigo(texto);
    const lineas = inventario.value?.lineas;
    if (!limpio || !lineas) return;
    const { lectura, linea, anotarYa } = buscarLinea(lineas, limpio, escrito);
    estado.reiniciar();
    if (!linea) {
      estado.lectura.value = lectura;
      return;
    }
    estado.elegir(linea, lectura);
    if (anotarYa) await guardar();
  };
}

/** Lo que la pantalla necesita saber de lo leído: si no es de la lista y si se encontraron más de las esperadas. */
function usarDerivados(estado: Estado) {
  return {
    sinLinea: computed(() => estado.lectura.value !== null && estado.linea.value === null),
    avisoDeMas: computed(() =>
      estado.linea.value && estado.resultado.value === 'encontrado'
        ? avisoDeCantidadDeMas(estado.linea.value, estado.cantidad.value)
        : '',
    ),
  };
}

/**
 * Lo que se pide mientras un conteo sigue en camino (otra lectura, «Contar» en una tarjeta) espera su turno y corre al
 * terminar, en orden: así no se pierde ni pisa el formulario que está en pantalla.
 */
function usarTurnos(enviando: Ref<boolean>) {
  const espera: Array<() => Promise<void> | void> = [];
  let corriendo = false;

  async function vaciar(): Promise<void> {
    if (corriendo) return;
    corriendo = true;
    while (espera.length) await espera.shift()?.();
    corriendo = false;
  }

  return async (accion: () => Promise<void> | void): Promise<void> => {
    espera.push(accion);
    if (!enviando.value) await vaciar();
    else if (!corriendo) void esperarFin(enviando).then(vaciar);
  };
}

/** Resuelve cuando termina el envío en curso. */
function esperarFin(enviando: Ref<boolean>): Promise<void> {
  return new Promise((resolver) => {
    const parar = watch(enviando, (ahora) => {
      if (ahora) return;
      parar();
      resolver();
    });
  });
}

/**
 * Lo que pasa al leer un código (cámara, lector de mano o escrito con Enter): si es de la lista y es una sola pieza, se
 * anota como encontrado de una vez; si es un grupo, se pide la cantidad; si no es de la lista, se pregunta antes de
 * anotarlo como sobrante.
 */
export function usarLecturaDeInventario(inventario: Ref<Inventario | null>) {
  const formulario = usarFormulario();
  const estado = usarEstadoDeLectura(() => (formulario.errores.value = {}));
  const ultima = ref<UltimaAnotacion | null>(null);
  const { guardar, anotarComoSobrante } = usarAnotacion(inventario, { estado, ultima, formulario });

  const turno = usarTurnos(formulario.enviando);
  const leer = usarLeer(inventario, estado, guardar);

  return {
    ...estado,
    ...usarDerivados(estado),
    ultima,
    enviando: formulario.enviando,
    errores: formulario.errores,
    leer: (texto: string, escrito = false) => turno(() => leer(texto, escrito)),
    guardar,
    anotarComoSobrante,
    cancelar: estado.reiniciar,
    contarLinea: (linea: LineaDeInventario) => turno(() => estado.elegir(linea, null)),
  };
}
