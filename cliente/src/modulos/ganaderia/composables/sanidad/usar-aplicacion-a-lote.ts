import { computed, ref, type ComputedRef } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiAplicaciones, type AplicacionRegistrada } from '../../servicios/aplicaciones.api';
import type { ProductoParaAplicar } from '../../servicios/catalogos.api';
import { rotuloDeAnimalEnManga, type AnimalParaPesar } from '../pesos/captura-de-manga';
import {
  aplicadaDeLaAplicacion,
  datosDeLaSerie,
  excluidosVigentes,
  nombrarAnimalEnError,
  pendientesDeSanidad,
  resumenParaAplicarALote,
  sinExcluidos,
} from './aplicaciones-de-la-manga';
import type { ContextoDeSanidad } from './contexto-de-sanidad';

/** Los animales del lote que faltan, o `null` si la manga no es de un lote. */
export function usarPendientesDeSanidad(
  contexto: ContextoDeSanidad,
  animalesDelLote: () => AnimalParaPesar[] | null,
): ComputedRef<AnimalParaPesar[] | null> {
  return computed(() => {
    const animales = animalesDelLote();
    return animales ? pendientesDeSanidad(animales, contexto.lista.aplicadas.value) : null;
  });
}

/** Los animales que el operador deja fuera de la serie y los que sí la reciben. */
function usarExcluidos(pendientes: ComputedRef<AnimalParaPesar[] | null>) {
  const marcados = ref<string[]>([]);
  const excluidos = computed(() => excluidosVigentes(pendientes.value ?? [], marcados.value));
  const aAplicar = computed(() => sinExcluidos(pendientes.value ?? [], excluidos.value));

  function alternarExcluido(animalId: string): void {
    marcados.value = marcados.value.includes(animalId)
      ? marcados.value.filter((id) => id !== animalId)
      : [...marcados.value, animalId];
  }

  return { excluidos, aAplicar, alternarExcluido };
}

/**
 * «Aplicar a todo el lote»: confirma con un resumen de qué, a cuántos y con qué retiro, y guarda la serie de los que
 * faltan en una sola solicitud (todos o ninguno).
 */
export function usarAplicacionALote(
  contexto: ContextoDeSanidad,
  contenido: {
    pendientes: ComputedRef<AnimalParaPesar[] | null>;
    producto: ComputedRef<ProductoParaAplicar | undefined>;
    /** Lo que se descontará de Inventarios si se aplica a tantos animales; vacío si no se descuenta. */
    descuentoPara: (animales: number) => string;
  },
) {
  const { excluidos, aAplicar, alternarExcluido } = usarExcluidos(contenido.pendientes);

  async function aplicarALote(): Promise<boolean> {
    const faltan = aAplicar.value;
    const filas = datosDeLaSerie(contexto.edicion.value, faltan, contexto.claveDe);
    const producto = contenido.producto.value;
    if (!filas || !producto || !faltan.length) return false;
    const datos = { nombreDelLote: contexto.jornada.value?.loteNombre ?? null, dejadosFuera: excluidos.value.length };
    const descuento = contenido.descuentoPara(faltan.length);
    const resumen = { producto, edicion: contexto.edicion.value, ...datos, descuento };
    const mensaje = resumenParaAplicarALote(resumen, faltan.length);
    const confirmar = { titulo: 'Aplicar a todo el lote', mensaje, textoConfirmar: `Aplicar a ${faltan.length}` };
    if (!(await usarAvisos().confirmar(confirmar))) return false;
    return guardarSerie(contexto, filas, faltan);
  }

  return { aplicarALote, aAplicar, excluidos, alternarExcluido };
}

async function guardarSerie(
  contexto: ContextoDeSanidad,
  filas: Parameters<typeof apiAplicaciones.registrarEnSerie>[1],
  faltan: AnimalParaPesar[],
): Promise<boolean> {
  const resultado: AplicacionRegistrada[] = [];
  const ok = await contexto.formulario.enviar(async () => {
    try {
      const { aplicaciones } = await apiAplicaciones.registrarEnSerie(contexto.jornada.value?.id ?? null, filas);
      resultado.push(...aplicaciones);
    } catch (error) {
      if (error instanceof Error) error.message = nombrarAnimalEnError(error.message, faltan);
      throw error;
    }
  });
  if (!ok) return false;
  const rotulos = new Map(faltan.map((animal) => [animal.id, rotuloDeAnimalEnManga(animal)]));
  contexto.lista.agregar(
    resultado.map(({ aplicacion }) => aplicadaDeLaAplicacion(aplicacion, rotulos.get(aplicacion.animalId))),
  );
  usarAvisos().exito(`Se aplicó a ${resultado.length} ${resultado.length === 1 ? 'animal' : 'animales'} del lote.`);
  return true;
}
