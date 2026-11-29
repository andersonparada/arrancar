import { computed, onMounted, reactive, ref, watch, type Ref } from 'vue';
import {
  consultaDe,
  definicionDeReporte,
  erroresDeFiltros,
  filtrosIniciales,
  type FiltrosDeReporte,
} from './definiciones-de-reportes';
import { puedeArmarseAlAbrir } from './opciones-de-reporte';
import { usarPeticionDeReporte } from './usar-peticion-de-reporte';
import { usarReferenciasDeReporte } from './usar-referencias-de-reporte';

/**
 * Los filtros de un reporte de Inventarios y cuándo pedirlo: al abrir (si los filtros iniciales sirven) y cada vez
 * que se pulsa «Ver reporte». Los errores de los filtros solo se muestran después de intentar.
 */
function usarFiltrosDeReporte(ruta: Ref<string>) {
  const definicion = computed(() => definicionDeReporte(ruta.value));
  const filtros = reactive<FiltrosDeReporte>(filtrosIniciales());
  const intentado = ref(false);
  const errores = computed(() => (definicion.value ? erroresDeFiltros(definicion.value, filtros) : {}));
  const consulta = computed(() => (definicion.value ? consultaDe(definicion.value, filtros) : {}));
  return {
    definicion,
    filtros,
    intentado,
    consulta,
    hayErrores: computed(() => Object.keys(errores.value).length > 0),
    erroresVisibles: computed(() => (intentado.value ? errores.value : {})),
  };
}

/** Quien no ve todas las bodegas no puede pedir el kardex de la empresa: cuando llegan sus bodegas, se elige la primera. */
function ponerBodegaObligatoria(bodega: Ref<string | null>, filtros: FiltrosDeReporte, alLlegar: () => void): void {
  watch(bodega, (elegida) => {
    if (!elegida || filtros.bodegaId) return;
    filtros.bodegaId = elegida;
    alLlegar();
  });
}

/**
 * Un reporte de Inventarios con sus filtros, sus selectores y su petición. Lo que el servidor rechaza (alcance,
 * permisos) se muestra con su mensaje en lugar de adivinarlo aquí.
 */
export function usarReporteDeInventarios(ruta: Ref<string>, articuloInicial: Ref<string | null>) {
  const base = usarFiltrosDeReporte(ruta);
  const referencias = usarReferenciasDeReporte(base.definicion);
  const peticion = usarPeticionDeReporte(computed(() => base.definicion.value?.ruta));

  async function generar(): Promise<void> {
    base.intentado.value = true;
    if (base.definicion.value && !base.hayErrores.value) await peticion.pedir(base.consulta.value);
  }

  function empezar(): void {
    Object.assign(base.filtros, filtrosIniciales(), { articuloId: articuloInicial.value });
    base.filtros.bodegaId = referencias.bodegaObligatoria.value;
    peticion.olvidar();
    base.intentado.value = false;
    const lista = puedeArmarseAlAbrir(base.definicion.value?.clave, base.filtros.bodegaId, referencias.veTodas);
    if (lista && !base.hayErrores.value) void generar();
  }

  function alLlegarLaBodega(): void {
    if (!base.hayErrores.value && !base.intentado.value) void generar();
  }

  onMounted(empezar);
  watch(ruta, empezar);
  ponerBodegaObligatoria(referencias.bodegaObligatoria, base.filtros, alLlegarLaBodega);

  const { definicion, filtros, erroresVisibles: errores } = base;
  return { definicion, filtros, errores, referencias, estado: peticion.estado, generar, exportar: peticion.exportar };
}
