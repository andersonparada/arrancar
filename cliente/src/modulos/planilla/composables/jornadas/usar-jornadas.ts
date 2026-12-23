import { computed, ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiJornadas, type Jornada } from '../../servicios/jornadas.api';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import {
  SIN_FILTROS_DE_JORNADAS,
  cuadrillasDeLaLista,
  filtrarJornadas,
  unirJornadas,
  type FiltrosDeJornadas,
} from './lista-de-jornadas';

const SIN_JORNADAS: Jornada[] = [];
/** Lo más que abarca una consulta: una jornada sin repartir no debe perderse por vieja. */
const DIAS_DE_PENDIENTES = 365;

async function traerJornadas(): Promise<Jornada[]> {
  const desde = fechaDeHoy(new Date(Date.now() - DIAS_DE_PENDIENTES * 86_400_000));
  const [recientes, pendientes] = await Promise.all([
    apiJornadas.listar(),
    apiJornadas.listar({ reparto: 'pendiente', desde }),
  ]);
  return unirJornadas(recientes.jornadas, pendientes.jornadas);
}

/** Las jornadas del último mes y las pendientes de antes; las sin repartir salen primero. */
export function usarJornadas() {
  const { datos: registros, cargando } = usarCarga(traerJornadas, SIN_JORNADAS, 'No se pudieron cargar las jornadas.');
  const filtros = ref<FiltrosDeJornadas>({ ...SIN_FILTROS_DE_JORNADAS });
  return {
    registros,
    cargando,
    filtros,
    visibles: computed(() => filtrarJornadas(registros.value, filtros.value)),
    cuadrillas: computed(() => cuadrillasDeLaLista(registros.value)),
    sinRepartir: computed(() => registros.value.filter((j) => j.situacion === 'sin_repartir').length),
  };
}
