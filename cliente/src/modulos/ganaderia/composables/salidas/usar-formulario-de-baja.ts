import { algunaTiene } from '../especies';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import { computed, onMounted, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAnimales } from '../../servicios/animales.api';
import { apiBajas } from '../../servicios/bajas.api';
import { tituloDeAnimal } from '../animales/filtros-del-hato';
import { crearClaveDeCaptura } from '../cabezas/clave-de-captura';
import { categoriaUnica } from '../cabezas/lotes-por-cabezas';
import { usarLotesPorCabezas } from '../cabezas/usar-lotes-por-cabezas';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import {
  bajaNueva,
  datosDeBaja,
  erroresDeBaja,
  pideCausa,
  pideDetalle,
  puedeEstarEnRetiro,
  resumenDeBaja,
  type EdicionDeBaja,
} from './edicion-de-baja';
import { usarForzadoDeRetiroDeCarne } from './usar-forzado-de-retiro-de-carne';
import type { ResultadoDeRegistro } from './usar-resultado-de-registro';

/** Si se llegó desde la ficha de un animal (`?animalId=`), ese animal ya viene elegido. */
async function elegirAnimalDeLaRuta(edicion: EdicionDeBaja, animalId: string | null): Promise<void> {
  if (!animalId) return;
  try {
    const animal = await apiAnimales.obtener(animalId);
    if (animal.estado === 'en_hato')
      Object.assign(edicion, { animalId: animal.id, animalTexto: tituloDeAnimal(animal) });
  } catch {
    // Sin el animal la persona lo busca y lo elige a mano.
  }
}

type Forzado = ReturnType<typeof usarForzadoDeRetiroDeCarne>;

interface ContextoDeBaja {
  edicion: Ref<EdicionDeBaja>;
  enKilos: (texto: string) => number | null;
  forzado: Forzado;
  clave: ReturnType<typeof crearClaveDeCaptura>;
  nombreDelLote: () => string;
  errores: Ref<Record<string, string>>;
  enviar: (accion: () => Promise<void>) => Promise<boolean>;
}

/** Pide confirmar la primera vez; con el forzado ya explicado en pantalla, no repite la pregunta. */
const confirmarBaja = (c: ContextoDeBaja): Promise<boolean> | boolean =>
  c.edicion.value.pideForzar ||
  usarAvisos().confirmar({
    titulo: 'Dar de baja',
    mensaje: resumenDeBaja(c.edicion.value, c.nombreDelLote()),
    textoConfirmar: 'Dar de baja',
    peligroso: true,
  });

/** Registra la baja; devuelve su id y los avisos, o `null` si no se registró o falta el motivo del forzado. */
async function registrarBaja(c: ContextoDeBaja): Promise<ResultadoDeRegistro | null> {
  const datos = datosDeBaja(c.edicion.value, c.enKilos);
  if (!datos) {
    c.errores.value = erroresDeBaja(c.edicion.value);
    return null;
  }
  if (!(await confirmarBaja(c))) return null;
  let resultado: ResultadoDeRegistro | null = null;
  const bien = await c.enviar(async () => {
    const conClave = 'loteId' in datos ? { ...datos, claveDeCaptura: c.clave.para(datos) } : datos;
    const respuesta = await c.forzado.intentar(() => apiBajas.registrar(conClave));
    if (respuesta) resultado = { id: respuesta.baja.id, avisos: respuesta.avisos };
  });
  if (bien && resultado) {
    c.clave.usada();
    usarAvisos().exito('Baja registrada.');
  }
  return bien ? resultado : null;
}

/** Los lotes y las categorías para dar de baja cabezas; con una sola categoría queda puesta. */
function usarCabezasQueSalen(edicion: Ref<EdicionDeBaja>) {
  const lotes = usarLotesPorCabezas();
  watch(() => edicion.value.loteId, lotes.saldos.pedir, { immediate: true });
  watch(
    () => lotes.saldos.de(edicion.value.loteId),
    (saldos) => (edicion.value.categoria = categoriaUnica(saldos) ?? edicion.value.categoria),
  );
  const nombreDelLote = () => lotes.lotes.value.find((l) => l.id === edicion.value.loteId)?.nombre ?? 'el lote';
  return { lotes, nombreDelLote };
}

/** Lo que llega en la dirección: un animal o un lote del que salen cabezas. */
function usarBajaNueva(animalId: string | null, loteId: string | null) {
  const conAnimales = algunaTiene(usarEspeciesHabilitadas().value, 'porAnimal');
  const edicion = ref<EdicionDeBaja>({ ...bajaNueva(animalId), porCabezas: !conAnimales });
  if (loteId) Object.assign(edicion.value, { porCabezas: true, loteId });
  onMounted(() => elegirAnimalDeLaRuta(edicion.value, animalId));
  const forzado = usarForzadoDeRetiroDeCarne(edicion, () => [
    edicion.value.animalId,
    edicion.value.loteId,
    edicion.value.cabezas,
    edicion.value.tipo,
    edicion.value.fecha,
  ]);
  return { edicion, forzado };
}

/** La categoría del animal elegido; si no se puede leer, no se descarta ninguna causa. */
function usarCategoriaDelAnimal(edicion: Ref<EdicionDeBaja>) {
  const categoria = ref<string | null>(null);
  watch(
    () => edicion.value.animalId,
    async (animalId) => {
      categoria.value = null;
      if (!animalId) return;
      const animal = await apiAnimales.obtener(animalId).catch(() => null);
      if (edicion.value.animalId === animalId) categoria.value = animal?.categoria ?? null;
    },
    { immediate: true },
  );
  return categoria;
}

/** Qué pide cada tipo de baja. */
const camposSegunElTipo = (edicion: Ref<EdicionDeBaja>) => ({
  conCausa: computed(() => pideCausa(edicion.value.tipo)),
  conDetalleObligatorio: computed(() => pideDetalle(edicion.value)),
  puedeEstarEnRetiro: computed(() => puedeEstarEnRetiro(edicion.value.tipo)),
});

/** Dar de baja un animal: lo escrito, lo que cada tipo de baja pide, el forzado del retiro y el guardado. */
export function usarFormularioDeBaja(animalId: string | null, loteId: string | null = null) {
  const { enviando, errores, enviar } = usarFormulario();
  const unidad = usarUnidadDePeso();
  const { edicion, forzado } = usarBajaNueva(animalId, loteId);
  const delLote = usarCabezasQueSalen(edicion);
  const categoriaDelAnimal = usarCategoriaDelAnimal(edicion);
  const clave = crearClaveDeCaptura();
  const { nombreDelLote, lotes } = delLote;
  const enKilos = unidad.enKilos;
  const guardar = () => registrarBaja({ edicion, enKilos, forzado, clave, nombreDelLote, errores, enviar });

  return {
    edicion,
    errores,
    enviando,
    forzado,
    guardar,
    unidad: unidad.unidad,
    lotes,
    categoriaDelAnimal,
    ...camposSegunElTipo(edicion),
  };
}
