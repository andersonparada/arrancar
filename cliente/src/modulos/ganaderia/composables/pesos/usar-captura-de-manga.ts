import { computed, ref, type Ref } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPesajes, type DatosDePesaje, type MetodoDePesaje } from '../../servicios/pesajes.api';
import type { Jornada } from '../../servicios/jornadas.api';
import type { UnidadDePeso } from '../animales/conversion-de-peso';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import {
  animalEscrito,
  datosDePesadaDeManga,
  queFaltaParaPesar,
  type AnimalParaPesar,
  type PesadaCapturada,
} from './captura-de-manga';
import { usarAnimalEnTurno } from './usar-animal-en-turno';
import { usarPesadasDeLaManga } from './usar-pesadas-de-la-manga';
import { usarSugerenciasDeManga } from './usar-sugerencias-de-manga';

type Turno = ReturnType<typeof usarAnimalEnTurno>;
type Lista = ReturnType<typeof usarPesadasDeLaManga>;

/** Lo que hace falta del animal en turno para elegirlo escribiendo su arete. */
interface TurnoDeArete {
  texto: Ref<string>;
  aviso: Ref<string>;
  elegir: (animal: AnimalParaPesar) => boolean;
}

/** Enter en el arete: toma el animal exacto o el único que coincide; si no, dice qué hacer. */
export function usarEleccionPorArete(
  turno: TurnoDeArete,
  sugerencias: { buscarYa: () => Promise<void>; coincidencias: Ref<AnimalParaPesar[]> },
  delLote: () => AnimalParaPesar[] | null,
) {
  async function elegirEscrito(): Promise<boolean> {
    if (delLote() === null) await sugerencias.buscarYa();
    const animal = animalEscrito(sugerencias.coincidencias.value, turno.texto.value);
    if (animal) return turno.elegir(animal);
    turno.aviso.value = turno.texto.value.trim()
      ? 'No se encontró ese animal. Revise el arete o toque uno de la lista.'
      : 'Escriba el arete del animal.';
    return false;
  }

  return { elegirEscrito };
}

/** Lo que se escribe para pesar al animal elegido: el peso y cómo se pesó. */
interface Entrada {
  peso: Ref<string>;
  metodo: Ref<MetodoDePesaje>;
}

/** Los datos de la pesada del animal elegido, o `null` si el peso escrito no sirve. */
function datosDeLaPesada(estado: { jornada: Jornada; turno: Turno; entrada: Entrada }, unidad: UnidadDePeso) {
  const { jornada, turno, entrada } = estado;
  const animalId = turno.elegido.value?.id ?? '';
  return datosDePesadaDeManga(
    { animalId, peso: entrada.peso.value, metodo: entrada.metodo.value },
    { fecha: jornada.fecha, jornadaId: jornada.id, unidad, clave: turno.clave() },
  );
}

type Enviar = ReturnType<typeof usarFormulario>['enviar'];

/** Registra el pesaje en el servidor; devuelve lo que se anota en la lista de la manga, o `null` si falló. */
async function registrarPesada(enviar: Enviar, datos: DatosDePesaje, rotulo: string): Promise<PesadaCapturada | null> {
  const guardadas: PesadaCapturada[] = [];
  const guardado = await enviar(async () => {
    const { pesaje } = await apiPesajes.registrar(datos);
    guardadas.push({ pesajeId: pesaje.id, animalId: datos.animalId, rotulo, pesoKg: Number(datos.pesoKg) });
  });
  return guardado ? (guardadas[0] ?? null) : null;
}

/** «Siguiente»: guarda el pesaje (con la clave de captura del animal elegido) y deja todo listo para el próximo. */
function usarGuardadoDePesada(
  contexto: { jornada: Ref<Jornada | null>; turno: Turno; lista: Lista },
  entrada: Entrada,
) {
  const { jornada, turno, lista } = contexto;
  const unidad = usarUnidadDePeso();
  const { enviando, errores, enviar } = usarFormulario();

  async function guardar(): Promise<boolean> {
    if (!jornada.value || !turno.elegido.value) return false;
    const datos = datosDeLaPesada({ jornada: jornada.value, turno, entrada }, unidad.unidad.value);
    if (!datos) {
      errores.value = { pesoKg: 'Escriba el peso como un número mayor que cero, con hasta 2 decimales.' };
      return false;
    }
    const pesada = await registrarPesada(enviar, datos, turno.texto.value);
    if (!pesada) return false;
    lista.agregar(pesada);
    entrada.peso.value = '';
    turno.limpiar();
    return true;
  }

  return { unidad, enviando, errores, guardar };
}

/**
 * La captura en serie de la manga de pesaje: arete, peso y «Siguiente». Cada pesaje se guarda al momento (con su clave
 * de captura, así un reintento no lo duplica) y queda en la lista con «Deshacer».
 */
export function usarCapturaDeManga(jornada: Ref<Jornada | null>, animalesDelLote: Ref<AnimalParaPesar[] | null>) {
  const lista = usarPesadasDeLaManga();
  const entrada: Entrada = { peso: ref(''), metodo: ref<MetodoDePesaje>('bascula') };
  const unidadParaAvisos = usarUnidadDePeso();
  const turno = usarAnimalEnTurno(lista.pesadas, (kilos) => unidadParaAvisos.mostrar(kilos));
  const guardado = usarGuardadoDePesada({ jornada, turno, lista }, entrada);
  const sugerencias = usarSugerenciasDeManga(turno.texto, {
    localidadId: () => jornada.value?.localidadId,
    animalesDelLote: () => animalesDelLote.value,
  });
  const falta = computed(() =>
    queFaltaParaPesar(turno.elegido.value, entrada.peso.value, guardado.unidad.unidad.value),
  );

  return {
    ...turno,
    ...lista,
    ...entrada,
    ...usarEleccionPorArete(turno, sugerencias, () => animalesDelLote.value),
    ...guardado,
    candidatos: sugerencias.candidatos,
    falta,
  };
}
