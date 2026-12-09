import { computed, type ComputedRef } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiAplicaciones, type AplicacionRegistrada } from '../../servicios/aplicaciones.api';
import type { ProductoParaAplicar } from '../../servicios/catalogos.api';
import { rotuloDeAnimalEnManga, type AnimalParaPesar } from '../pesos/captura-de-manga';
import {
  aplicadaDeLaAplicacion,
  datosDeLaSerie,
  pendientesDeSanidad,
  resumenParaAplicarALote,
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

/**
 * «Aplicar a todo el lote»: confirma con un resumen de qué, a cuántos y con qué retiro, y guarda la serie de los que
 * faltan en una sola solicitud (todos o ninguno).
 */
export function usarAplicacionALote(
  contexto: ContextoDeSanidad,
  contenido: {
    pendientes: ComputedRef<AnimalParaPesar[] | null>;
    producto: ComputedRef<ProductoParaAplicar | undefined>;
  },
) {
  const avisos = usarAvisos();

  async function aplicarALote(): Promise<boolean> {
    const faltan = contenido.pendientes.value ?? [];
    const filas = datosDeLaSerie(contexto.edicion.value, faltan, contexto.claveDe);
    const producto = contenido.producto.value;
    if (!filas || !producto || !faltan.length) return false;
    const mensaje = resumenParaAplicarALote(
      { producto, edicion: contexto.edicion.value, nombreDelLote: contexto.jornada.value?.loteNombre ?? null },
      faltan.length,
    );
    const textoConfirmar = `Aplicar a ${faltan.length}`;
    if (!(await avisos.confirmar({ titulo: 'Aplicar a todo el lote', mensaje, textoConfirmar }))) return false;
    return guardarSerie(contexto, filas, faltan);
  }

  return { aplicarALote };
}

async function guardarSerie(
  contexto: ContextoDeSanidad,
  filas: Parameters<typeof apiAplicaciones.registrarEnSerie>[1],
  faltan: AnimalParaPesar[],
): Promise<boolean> {
  const resultado: AplicacionRegistrada[] = [];
  const ok = await contexto.formulario.enviar(async () => {
    const { aplicaciones } = await apiAplicaciones.registrarEnSerie(contexto.jornada.value?.id ?? null, filas);
    resultado.push(...aplicaciones);
  });
  if (!ok) return false;
  const rotulos = new Map(faltan.map((animal) => [animal.id, rotuloDeAnimalEnManga(animal)]));
  contexto.lista.agregar(
    resultado.map(({ aplicacion }) => aplicadaDeLaAplicacion(aplicacion, rotulos.get(aplicacion.animalId))),
  );
  usarAvisos().exito(`Se aplicó a ${resultado.length} ${resultado.length === 1 ? 'animal' : 'animales'} del lote.`);
  return true;
}
