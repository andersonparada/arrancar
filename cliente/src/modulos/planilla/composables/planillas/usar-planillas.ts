import { computed, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiGruposDePago, type GrupoDePago } from '../../servicios/grupos-de-pago.api';
import { apiPlanillas, type Planilla } from '../../servicios/planillas.api';
import {
  aniosDePlanillas,
  contarPorEstado,
  filtrarPlanillas,
  SIN_FILTROS_DE_PLANILLAS,
  type FiltrosDePlanillas,
} from './filtros-de-planillas';
import { usarFiniquitoNuevo } from './usar-finiquito-nuevo';
import { usarPlanillaNueva } from './usar-planilla-nueva';

const SIN_PLANILLAS: Planilla[] = [];
const SIN_GRUPOS: GrupoDePago[] = [];

/** Los grupos dan el nombre y el selector; si quien mira no puede verlos, las planillas salen sin ese dato. */
const gruposVisibles = (): Promise<GrupoDePago[]> => apiGruposDePago.listar().catch(() => SIN_GRUPOS);

/** La lista de planillas con sus filtros y la ventana para crear una nueva. */
export function usarPlanillas() {
  const filtros = ref<FiltrosDePlanillas>({ ...SIN_FILTROS_DE_PLANILLAS });
  const lista = usarCarga(() => apiPlanillas.listar(), SIN_PLANILLAS, 'No se pudieron cargar las planillas.');
  const grupos = usarCarga(gruposVisibles, SIN_GRUPOS, 'No se pudieron cargar los grupos de pago.');
  const nombres = computed(() => new Map(grupos.datos.value.map((g) => [g.id, g.nombre])));

  return {
    registros: lista.datos,
    cargando: lista.cargando,
    fallo: lista.fallo,
    filtros,
    grupos: grupos.datos,
    nombreDelGrupo: (id: string): string => nombres.value.get(id) ?? 'Grupo de pago',
    visibles: computed(() => filtrarPlanillas(lista.datos.value, filtros.value)),
    anios: computed(() => aniosDePlanillas(lista.datos.value)),
    porEstado: computed(() => contarPorEstado(lista.datos.value)),
    nueva: usarPlanillaNueva(() => grupos.datos.value),
    finiquito: usarFiniquitoNuevo(() => grupos.datos.value),
    /** La empresa liquida en Arrancar a quienes terminan su relación (`planilla.finiquito.habilitado`). */
    finiquitoHabilitado: usarSesion().config('planilla.finiquito.habilitado', true),
  };
}
