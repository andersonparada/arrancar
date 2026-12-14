import { computed, reactive, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCiclos, type Ciclo } from '../../servicios/ciclos.api';
import { apiLabores, type FiltrosDeLabores, type Labor } from '../../servicios/labores.api';
import { opcionesDeLocalidades } from '../siembra/opciones-de-siembra';
import { usarCatalogosDeCultivos } from '../siembra/usar-catalogos-de-cultivos';
import { opcionesDeFiltroDeCiclo } from './opciones-de-labor';
import { usarAnulacionDeLabor } from './usar-anulacion-de-labor';

const SIN_LABORES: Labor[] = [];
const SIN_CICLOS: Ciclo[] = [];
const SIN_FILTROS = { cicloId: null, localidadId: null, desde: null, hasta: null };

/** Lo que se ofrece en los filtros: los ciclos (si el usuario los ve y la lista no es de un ciclo) y las localidades. */
function usarOpcionesDeFiltros(ofreceCiclos: boolean) {
  const sesion = usarSesion();
  const catalogos = usarCatalogosDeCultivos();
  const puede = ofreceCiclos && sesion.puede('cultivos.ciclos.ver');
  const { datos: ciclos } = usarCarga(
    () => (puede ? apiCiclos.listar() : Promise.resolve(SIN_CICLOS)),
    SIN_CICLOS,
    'No se pudieron cargar los ciclos.',
  );
  return {
    opcionesDeCiclo: computed(() => opcionesDeFiltroDeCiclo(ciclos.value)),
    opcionesDeLocalidad: computed(() => [
      { valor: null, texto: 'Todas las localidades' },
      ...opcionesDeLocalidades(catalogos.value.localidades).slice(1),
    ]),
  };
}

/**
 * Las labores con sus filtros (ciclo, localidad y fechas) y su anulación. Con `cicloFijo` la lista es la de ese ciclo
 * y el filtro de ciclo no se ofrece.
 */
export function usarLabores(cicloFijo: string | null = null) {
  const filtros = reactive<FiltrosDeLabores>({ ...SIN_FILTROS, cicloId: cicloFijo });
  const { datos, cargando, cargar } = usarCarga(
    () => apiLabores.listar(filtros),
    SIN_LABORES,
    'No se pudieron cargar las labores.',
  );
  watch(filtros, () => void cargar());
  const hayFiltros = computed(
    () => [filtros.localidadId, filtros.desde, filtros.hasta].some(Boolean) || (!cicloFijo && !!filtros.cicloId),
  );
  const limpiar = () => Object.assign(filtros, { ...SIN_FILTROS, cicloId: cicloFijo });

  return {
    ...usarOpcionesDeFiltros(cicloFijo === null),
    filtros,
    registros: datos,
    cargando,
    hayFiltros,
    limpiar,
    anulacion: usarAnulacionDeLabor(cargar),
  };
}
