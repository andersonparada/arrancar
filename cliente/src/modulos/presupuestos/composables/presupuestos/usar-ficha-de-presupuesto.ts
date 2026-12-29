import { computed } from 'vue';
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

/** La ficha: el presupuesto con sus renglones, su historial y los rubros que se pueden elegir. */
export function usarFichaDePresupuesto(presupuestoId: string) {
  const { datos, cargando, fallo, cargar } = usarCarga(
    () => traer(presupuestoId),
    { presupuesto: null, cambios: [] } as Ficha,
    'No se pudo cargar el presupuesto.',
  );
  const rubros = usarCarga(() => apiRubros.listar(), [] as Rubro[], 'No se pudieron cargar los rubros.');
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
    recargar: cargar,
    recargarRubros: rubros.cargar,
  };
}
