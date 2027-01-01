import { computed, onMounted, reactive, ref, watch, type Ref } from 'vue';
import type { Periodo } from '@/modulos/core/utilidades/periodos-de-reporte';
import {
  consultaDeReporte,
  definicionDeReporte,
  erroresDeReporte,
  filtrosDeEntrada,
  filtrosInicialesDeReporte,
  type FiltrosDeReporte,
} from './definiciones-de-reportes';
import { usarOpcionesDeReporte } from './usar-opciones-de-reporte';
import { usarPeticionDeReporte } from './usar-peticion-de-reporte';

/** Los filtros escritos; los errores solo se muestran después de intentar. */
function usarFiltros(clave: Ref<string>) {
  const definicion = computed(() => definicionDeReporte(clave.value));
  const filtros = reactive<FiltrosDeReporte>(filtrosInicialesDeReporte(new Date()));
  const intentado = ref(false);
  const errores = computed(() =>
    definicion.value && intentado.value ? erroresDeReporte(definicion.value, filtros) : {},
  );
  return { definicion, filtros, intentado, errores };
}

/**
 * Un reporte: se arma solo al abrirlo (el mes en curso o a hoy); Enter o «Ver reporte» lo vuelve a armar y un período
 * frecuente lo arma con un toque.
 */
export function usarReporteDeVentas(clave: Ref<string>, fechaPedida = '') {
  const { definicion, filtros, intentado, errores } = usarFiltros(clave);
  const referencias = usarOpcionesDeReporte(definicion);
  const { estado, pedir, exportar, olvidar } = usarPeticionDeReporte();

  async function generar(): Promise<void> {
    intentado.value = true;
    const actual = definicion.value;
    if (!actual || Object.keys(erroresDeReporte(actual, filtros)).length) return;
    await pedir(actual.clave, consultaDeReporte(actual, filtros));
  }

  function elegirPeriodo(periodo: Periodo): void {
    Object.assign(filtros, periodo);
    void generar();
  }

  function empezar(): void {
    Object.assign(filtros, filtrosDeEntrada(definicion.value, new Date(), fechaPedida));
    olvidar();
    void generar();
  }

  onMounted(empezar);
  watch(clave, empezar);

  return { definicion, filtros, errores, referencias, estado, generar, elegirPeriodo, exportar };
}
