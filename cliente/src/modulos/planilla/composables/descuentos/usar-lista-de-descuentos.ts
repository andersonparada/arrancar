import { computed, ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import { apiDescuentos, type Descuento, type FiltroDeDescuentos } from '../../servicios/descuentos.api';
import { apiTrabajadores, type Trabajador } from '../../servicios/trabajadores.api';
import {
  SIN_FILTROS,
  contarPorEstado,
  estadoParaElServidor,
  filtrarDescuentos,
  ordenarDescuentos,
  type FiltrosDeDescuentos,
} from './filtros-de-descuentos';

const SIN_DESCUENTOS: Descuento[] = [];
const SIN_PERSONAS: Trabajador[] = [];

/**
 * Las personas de la empresa por nombre: para elegirlas y para nombrar a quien tiene cada descuento. Sin permiso de ver
 * trabajadores no se piden: el nombre viene con los descuentos (`conocidos`).
 */
export function usarPersonasDeDescuentos(
  fija: { id: string; nombre: string } | null,
  conocidos: () => readonly Descuento[] = () => SIN_DESCUENTOS,
) {
  const veTrabajadores = usarSesion().puede('planilla.trabajadores.ver');
  const listar = () => (veTrabajadores ? apiTrabajadores.listar() : Promise.resolve(SIN_PERSONAS));
  const { datos } = usarCarga(listar, SIN_PERSONAS, 'No se pudo cargar la lista de personas.');
  const nombres = computed(() => new Map(datos.value.map((persona) => [persona.id, persona.nombre])));
  const activas = computed(() =>
    datos.value.filter((persona) => persona.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  );
  const delDescuento = (id: string) => conocidos().find((uno) => uno.trabajadorId === id)?.trabajadorNombre;
  return {
    nombreDe: (id: string): string =>
      fija?.id === id ? fija.nombre : (nombres.value.get(id) ?? delDescuento(id) ?? ''),
    opciones: computed(() => opcionesDeRegistros(activas.value, (p) => `${p.nombre} (${p.codigo})`, true)),
  };
}

/** Qué pide al servidor cada filtro: la persona de la ficha, la clase y un estado exacto. */
const consultaDe = (trabajadorId: string | null, filtros: FiltrosDeDescuentos): FiltroDeDescuentos => ({
  ...(trabajadorId ? { trabajadorId } : {}),
  ...(filtros.clase ? { clase: filtros.clase } : {}),
  ...(estadoParaElServidor(filtros.estado) ? { estado: estadoParaElServidor(filtros.estado)! } : {}),
});

/**
 * Los descuentos de la empresa o, con `fija`, los de esa persona. Clase y estado exacto los filtra el servidor; «vigentes
 * y por pagar» y el texto, la pantalla.
 */
export function usarListaDeDescuentos(fija: { id: string; nombre: string } | null) {
  const filtros = ref<FiltrosDeDescuentos>({ ...SIN_FILTROS });
  const { datos, cargando, cargar } = usarCarga(
    () => apiDescuentos.listar(consultaDe(fija?.id ?? null, filtros.value)),
    SIN_DESCUENTOS,
    'No se pudieron cargar los descuentos.',
  );
  const personas = usarPersonasDeDescuentos(fija, () => datos.value);
  watch(() => [filtros.value.clase, estadoParaElServidor(filtros.value.estado)], cargar);
  const visibles = computed(() =>
    ordenarDescuentos(filtrarDescuentos(datos.value, filtros.value, personas.nombreDe), personas.nombreDe),
  );
  const conteo = computed(() => contarPorEstado(datos.value));
  return { filtros, cargando, recargar: cargar, personas, descuentos: datos, visibles, conteo };
}
