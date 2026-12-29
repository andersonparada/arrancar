import { computed, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPresupuestos, type Cambio, type PresupuestoConRenglones } from '../../servicios/presupuestos.api';
import { apiRubros, type Rubro } from '../../servicios/rubros.api';
import { seccionesDe } from './filas';
import { mesesDe } from './meses';

interface Ficha {
  presupuesto: PresupuestoConRenglones | null;
  cambios: Cambio[];
}

async function traer(id: string): Promise<Ficha> {
  const presupuesto = await apiPresupuestos.obtener(id);
  const cambios = presupuesto.estado === 'borrador' ? [] : await apiPresupuestos.cambios(id);
  return { presupuesto, cambios };
}

const SIN_RELEER = 'No se guardó: no se pudo volver a leer el presupuesto. Revise su conexión e intente otra vez.';

/**
 * Antes de escribir: si la última lectura falló, en pantalla puede faltar lo recién guardado y decidir con eso
 * duplicaría o perdería un monto. Se vuelve a leer y, si tampoco se puede, no se escribe.
 */
function usarLecturaAlDia(fallo: Ref<boolean>, cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  return async (): Promise<boolean> => {
    if (fallo.value) await cargar();
    if (fallo.value) avisos.error(SIN_RELEER);
    return !fallo.value;
  };
}

/** Sin permiso de ver rubros no se piden: la ficha abre igual y explica por qué no se puede anotar. */
function usarRubrosParaElegir() {
  const veRubros = usarSesion().puede('presupuestos.rubros.ver');
  const pedir = () => (veRubros ? apiRubros.listar() : Promise.resolve([]));
  return { rubros: usarCarga(pedir, [] as Rubro[], 'No se pudieron cargar los rubros.'), veRubros };
}

/** La ficha: el presupuesto con sus renglones, su historial y los rubros que se pueden elegir. */
export function usarFichaDePresupuesto(presupuestoId: string) {
  const { datos, cargando, fallo, cargar } = usarCarga(
    () => traer(presupuestoId),
    { presupuesto: null, cambios: [] } as Ficha,
    'No se pudo cargar el presupuesto.',
  );
  const { rubros, veRubros } = usarRubrosParaElegir();
  const presupuesto = computed(() => datos.value.presupuesto);
  const meses = computed(() =>
    presupuesto.value ? mesesDe(presupuesto.value.mesInicial, presupuesto.value.meses) : [],
  );
  const secciones = computed(() => seccionesDe(presupuesto.value?.renglones ?? []));
  const renglones = computed(() => presupuesto.value?.renglones ?? []);
  const editable = computed(() => presupuesto.value?.estado === 'borrador');
  /** La primera carga es la única que tapa la pantalla: al recargar no se pierde el lugar. */
  const esperando = computed(() => cargando.value && !presupuesto.value);

  return {
    ...{ presupuesto, meses, renglones, secciones, editable, esperando, fallo },
    cambios: computed(() => datos.value.cambios),
    rubros: rubros.datos,
    veRubros,
    recargar: cargar,
    alDia: usarLecturaAlDia(fallo, cargar),
    recargarRubros: rubros.cargar,
  };
}
