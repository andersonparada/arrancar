import { computed, ref, watch, type Ref } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { ProductoParaAplicar } from '../../servicios/catalogos.api';
import { apiAplicaciones, type AplicacionRegistrada } from '../../servicios/aplicaciones.api';
import type { Jornada } from '../../servicios/jornadas.api';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { textoDeDescuento } from '../descarga/edicion-de-descarga';
import { usarReferenciasDeDescarga } from '../descarga/usar-referencias-de-descarga';
import { animalEscrito, claveNueva, rotuloDeAnimalEnManga, type AnimalParaPesar } from '../pesos/captura-de-manga';
import { usarSugerenciasDeManga } from '../pesos/usar-sugerencias-de-manga';
import { aplicadaDeLaAplicacion } from './aplicaciones-de-la-manga';
import type { ContextoDeSanidad } from './contexto-de-sanidad';
import {
  aplicacionNueva,
  datosDeAplicacion,
  erroresDeAplicacion,
  queFaltaParaAplicar,
  type EdicionDeAplicacion,
} from './edicion-de-aplicacion';
import { usarAplicacionALote, usarPendientesDeSanidad } from './usar-aplicacion-a-lote';
import { usarAplicacionesDeLaManga } from './usar-aplicaciones-de-la-manga';

/**
 * Una clave de captura por animal mientras no cambie lo que se aplica: reintentar tras una caída de la señal no duplica,
 * y cambiar el producto o la dosis empieza claves nuevas.
 */
function usarClavesDeCaptura(edicion: Ref<EdicionDeAplicacion>) {
  let claves = new Map<string, string>();
  watch(edicion, () => (claves = new Map()), { deep: true });
  return (animalId: string): string => {
    const clave = claves.get(animalId) ?? claveNueva();
    claves.set(animalId, clave);
    return clave;
  };
}

/** Lo que se aplica: parte con el responsable y la fecha de la manga en cuanto se abre la jornada. */
function usarEdicionDeLaManga(jornada: Ref<Jornada | null>) {
  const edicion = ref<EdicionDeAplicacion>(aplicacionNueva());
  watch(jornada, (abierta) => {
    if (abierta) edicion.value = aplicacionNueva(abierta.responsable, abierta.fecha);
  });
  return { edicion, claveDe: usarClavesDeCaptura(edicion) };
}

/** Lo escrito en el arete y el aviso de por qué no se pudo aplicar. */
function usarCampoDelArete() {
  const texto = ref('');
  const aviso = ref('');
  watch(texto, () => (aviso.value = ''));

  function limpiar(): void {
    texto.value = '';
    aviso.value = '';
  }

  return { texto, aviso, limpiar };
}

type Campo = ReturnType<typeof usarCampoDelArete>;

/** Aplica el producto al animal y deja el arete listo para el siguiente. */
function usarAplicacionAUno(contexto: ContextoDeSanidad, campo: Campo) {
  const { jornada, edicion, lista, formulario } = contexto;

  async function guardar(animal: AnimalParaPesar, datos: ReturnType<typeof datosDeAplicacion>): Promise<boolean> {
    const resultado: AplicacionRegistrada[] = [];
    const jornadaId = jornada.value?.id ?? null;
    const ok = await formulario.enviar(async () => {
      if (datos) resultado.push(await apiAplicaciones.registrar({ ...datos, jornadaId }));
    });
    if (!ok || !resultado[0]) return false;
    lista.agregar([aplicadaDeLaAplicacion(resultado[0].aplicacion, rotuloDeAnimalEnManga(animal))]);
    campo.limpiar();
    return true;
  }

  async function aplicarA(animal: AnimalParaPesar): Promise<boolean> {
    if (lista.aplicadas.value.some((aplicada) => aplicada.animalId === animal.id)) {
      campo.aviso.value = `${rotuloDeAnimalEnManga(animal)} ya recibió esto en esta manga. Para repetirlo, toque «Deshacer» en la lista.`;
      return false;
    }
    const datos = datosDeAplicacion(edicion.value, animal.id, contexto.claveDe(animal.id));
    if (datos) return guardar(animal, datos);
    formulario.errores.value = erroresDeAplicacion(edicion.value);
    return false;
  }

  return { aplicarA };
}

/** Enter en el arete: toma el animal exacto o el único que coincide. */
function usarEleccionPorArete(
  campo: Campo,
  contexto: { jornada: Ref<Jornada | null>; delLote: () => AnimalParaPesar[] | null },
  aplicarA: (animal: AnimalParaPesar) => Promise<boolean>,
) {
  const sugerencias = usarSugerenciasDeManga(campo.texto, {
    localidadId: () => contexto.jornada.value?.localidadId,
    animalesDelLote: contexto.delLote,
  });

  async function aplicarAlEscrito(): Promise<boolean> {
    if (contexto.delLote() === null) await sugerencias.buscarYa();
    const animal = animalEscrito(sugerencias.coincidencias.value, campo.texto.value);
    if (animal) return aplicarA(animal);
    campo.aviso.value = campo.texto.value.trim()
      ? 'No se encontró ese animal. Revise el arete o toque uno de la lista.'
      : 'Escriba el arete del animal.';
    return false;
  }

  return { aplicarAlEscrito, candidatos: sugerencias.candidatos };
}

/** Lo que se puede descontar de Inventarios con el producto elegido y la frase que lo explica al confirmar. */
function usarDescuentoDeLaManga(edicion: Ref<EdicionDeAplicacion>, productos: Ref<ProductoParaAplicar[]>) {
  const producto = computed(() => productos.value.find((p) => p.id === edicion.value.productoId));
  const referencias = usarReferenciasDeDescarga({
    bodegaId: () => edicion.value.descarga.bodegaId,
    articuloId: () => producto.value?.articuloId ?? null,
    loteId: () => edicion.value.descarga.loteId,
  });
  const descuentoPara = (animales: number): string =>
    textoDeDescuento(edicion.value.descarga, {
      animales,
      bodega: referencias.nombreDeBodega(edicion.value.descarga.bodegaId),
      unidad: referencias.hay.value?.unidad ?? null,
      lote: referencias.codigoDeLote(edicion.value.descarga.loteId),
    });
  return { producto, referencias, descuentoPara };
}

/**
 * La captura en serie de la manga de sanidad: se elige el producto una vez y cada arete se aplica con Intro; con un lote,
 * «aplicar a todo el lote» pone el producto a los que faltan, todos o ninguno.
 */
export function usarCapturaDeSanidad(jornada: Ref<Jornada | null>, animalesDelLote: Ref<AnimalParaPesar[] | null>) {
  const catalogos = usarCatalogos(['ganaderia.sanidad.crear']);
  const campo = usarCampoDelArete();
  const formulario = usarFormulario();
  const { edicion, claveDe } = usarEdicionDeLaManga(jornada);
  const lista = usarAplicacionesDeLaManga();
  const contexto: ContextoDeSanidad = { jornada, edicion, lista, formulario, claveDe };
  const pendientes = usarPendientesDeSanidad(contexto, () => animalesDelLote.value);
  const { producto, referencias, descuentoPara } = usarDescuentoDeLaManga(edicion, catalogos.productosParaAplicar);
  const aUno = usarAplicacionAUno(contexto, campo);
  return {
    ...lista,
    ...aUno,
    ...usarEleccionPorArete(campo, { jornada, delLote: () => animalesDelLote.value }, aUno.aplicarA),
    ...usarAplicacionALote(contexto, { pendientes, producto, descuentoPara }),
    ...campo,
    edicion,
    enviando: formulario.enviando,
    errores: formulario.errores,
    productos: catalogos.productosParaAplicar,
    referencias,
    pendientes,
    falta: computed(() => queFaltaParaAplicar(edicion.value)),
  };
}
