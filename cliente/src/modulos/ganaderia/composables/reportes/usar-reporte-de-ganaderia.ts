import { computed, onMounted, reactive, ref, watch, type ComputedRef, type Ref } from 'vue';
import { definicionDeReporte, type DefinicionDeReporte, type FiltrosDeReporte } from './definiciones-de-reportes';
import { consultaDe, erroresDeFiltros, filtrosIniciales, periodosRapidos } from './filtros-de-reportes';
import { lineasDeFiltros } from './lineas-de-filtros';
import { usarPeticionDeReporte, type EstadoDePeticion } from './usar-peticion-de-reporte';
import { usarReferenciasDeReportes } from './usar-referencias-de-reportes';

/** Los filtros del reporte y sus errores; los errores solo se muestran después de intentar. */
function usarFiltrosDelReporte(ruta: Ref<string>) {
  const definicion = computed(() => definicionDeReporte(ruta.value));
  const filtros = reactive<FiltrosDeReporte>(filtrosIniciales());
  const intentado = ref(false);
  const errores = computed(() => (definicion.value ? erroresDeFiltros(definicion.value, filtros) : {}));
  return {
    definicion,
    filtros,
    intentado,
    hayErrores: computed(() => Object.keys(errores.value).length > 0),
    erroresVisibles: computed(() => (intentado.value ? errores.value : {})),
  };
}

type Referencias = ReturnType<typeof usarReferenciasDeReportes>;
type Base = ReturnType<typeof usarFiltrosDelReporte>;
type Peticion = ReturnType<typeof usarPeticionDeReporte>;

/** Lo que dice el encabezado de papel: lo propio del reporte y los filtros con los que se armó. */
const lineasDelPapel = (
  definicion: ComputedRef<DefinicionDeReporte | undefined>,
  estado: EstadoDePeticion,
  referencias: Referencias,
) =>
  computed(() => [
    ...(estado.vista?.encabezado ?? []),
    ...(definicion.value ? lineasDeFiltros(definicion.value, estado.consulta, referencias.opciones.value) : []),
  ]);

/** El reporte del conteo nace con el conteo cerrado más reciente: es lo que casi siempre se quiere ver. */
function alLlegarLosConteos(
  referencias: Referencias,
  { definicion, filtros }: Base,
  generar: () => Promise<void>,
): void {
  watch(referencias.conteos, () => {
    if (definicion.value?.clave !== 'conteo' || filtros.conteoId) return;
    filtros.conteoId = referencias.opciones.value.conteoId?.[0]?.valor ?? null;
    if (filtros.conteoId) void generar();
  });
}

/** Cuándo se pide el reporte: al abrir, al cambiar de reporte y cada vez que se pulsa «Ver reporte». */
function usarCicloDelReporte(ruta: Ref<string>, partes: { base: Base; referencias: Referencias; peticion: Peticion }) {
  const { base, referencias, peticion } = partes;
  const { definicion, filtros } = base;

  async function generar(): Promise<void> {
    base.intentado.value = true;
    if (definicion.value && !base.hayErrores.value) await peticion.pedir(consultaDe(definicion.value, filtros));
  }

  function empezar(): void {
    Object.assign(filtros, filtrosIniciales());
    peticion.olvidar();
    base.intentado.value = false;
    if (definicion.value?.clave !== 'conteo') void generar();
  }

  alLlegarLosConteos(referencias, base, generar);
  onMounted(empezar);
  watch(ruta, () => {
    referencias.recargar();
    empezar();
  });
  return generar;
}

/**
 * Un reporte de Ganadería con sus filtros, sus selectores y su petición. Abre con los filtros iniciales (el año en
 * curso) y se arma cada vez que se pulsa «Ver reporte». Lo que el servidor rechaza (alcance, permisos, topes) se
 * muestra con su mensaje en lugar de adivinarlo aquí.
 */
export function usarReporteDeGanaderia(ruta: Ref<string>) {
  const base = usarFiltrosDelReporte(ruta);
  const { definicion, filtros } = base;
  const referencias = usarReferenciasDeReportes(definicion);
  const peticion = usarPeticionDeReporte(definicion, { nombreDeFinca: referencias.nombreDeFinca });
  const generar = usarCicloDelReporte(ruta, { base, referencias, peticion });
  return {
    ...{ definicion, filtros, referencias, estado: peticion.estado, errores: base.erroresVisibles },
    ...{ periodos: periodosRapidos(), generar, exportar: peticion.exportar },
    lineasDelPapel: lineasDelPapel(definicion, peticion.estado, referencias),
  };
}
