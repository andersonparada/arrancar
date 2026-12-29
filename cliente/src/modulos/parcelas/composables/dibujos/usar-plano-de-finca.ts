import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPlano, type PlanoDeLocalidad, type Posicion } from '../../servicios/dibujos.api';
import { apiParcelas } from '../../servicios/parcelas.api';
import {
  figurasDelPlano,
  filtrar,
  lienzoDelPlano,
  localidadesDe,
  opcionesDelPlano,
  SIN_FILTROS_DE_PLANO,
  type FiltrosDelPlano,
} from './plano-de-finca';
import { mensajeDeUbicacion, motivoSinUbicacion } from './usar-ubicacion';

const PLANO_VACIO: PlanoDeLocalidad = { parcelas: [], sinDibujo: [], avisos: [], revisionIncompleta: false };

/** «Usted está aquí», solo al pedirlo; la posición no sale del teléfono. */
function usarAqui() {
  const avisos = usarAvisos();
  const aqui = ref<Posicion | null>(null);

  function ubicarme(): void {
    const motivo = motivoSinUbicacion();
    if (motivo) return void avisos.error(motivo);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => (aqui.value = [coords.longitude, coords.latitude]),
      (fallo) => avisos.error(mensajeDeUbicacion(fallo.code)),
      { enableHighAccuracy: true, timeout: 30_000 },
    );
  }

  return { aqui, ubicarme };
}

/** El plano de la finca elegida; se vuelve a pedir al cambiar de finca. */
function usarPlanoCargado(localidadId: Ref<string | null>) {
  const avisos = usarAvisos();
  const plano = ref<PlanoDeLocalidad>(PLANO_VACIO);
  const cargandoPlano = ref(false);
  watch(localidadId, async (id) => {
    plano.value = PLANO_VACIO;
    if (!id) return;
    cargandoPlano.value = true;
    try {
      plano.value = await apiPlano.obtener(id);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar el plano.');
    } finally {
      cargandoPlano.value = false;
    }
  });
  return { plano, cargandoPlano };
}

/** La finca elegida y su plano. La primera por nombre se elige sola. */
function usarFincaElegida() {
  const localidadId = ref<string | null>(null);
  const localidades = usarCarga(
    async () => localidadesDe(await apiParcelas.listar({})),
    [] as ReturnType<typeof localidadesDe>,
    'No se pudieron cargar las fincas.',
  );
  watch(localidades.datos, (lista) => (localidadId.value ??= lista[0]?.valor ?? null));
  const { plano, cargandoPlano } = usarPlanoCargado(localidadId);
  const cargando = computed(() => localidades.cargando.value || cargandoPlano.value);
  return { localidadId, localidades: localidades.datos, plano, cargando };
}

export function usarPlanoDeFinca() {
  const finca = usarFincaElegida();
  const filtros = ref<FiltrosDelPlano>({ ...SIN_FILTROS_DE_PLANO });
  watch(finca.localidadId, () => (filtros.value = { ...SIN_FILTROS_DE_PLANO }));
  const visibles = computed(() => filtrar(finca.plano.value.parcelas, filtros.value));
  // El lienzo sale de todas las parcelas: filtrar no mueve el plano.
  const lienzo = computed(() => lienzoDelPlano(finca.plano.value));
  const figuras = computed(() => (lienzo.value ? figurasDelPlano(visibles.value, lienzo.value) : []));
  const opciones = computed(() => opcionesDelPlano(finca.plano.value.parcelas));
  return { ...finca, ...usarAqui(), filtros, visibles, lienzo, figuras, opciones };
}
