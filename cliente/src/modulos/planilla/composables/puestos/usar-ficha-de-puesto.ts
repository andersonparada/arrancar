import { computed, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPuestos, type OcupanteDelPuesto, type Puesto } from '../../servicios/puestos.api';
import { ordenarOcupantes } from './detalles-de-puesto';
import { usarAplicarPuesto } from './usar-aplicar-puesto';
import { eliminarPuesto, inactivarPuesto, reactivarPuesto } from './usar-cambios-de-estado-de-puesto';

const SIN_OCUPANTES: OcupanteDelPuesto[] = [];

/** Trae el puesto y, solo con `planilla.puestos.aplicar`, quienes lo ocupan hoy. */
function usarPuestoYOcupantes(puestoId: string) {
  const puesto = ref<Puesto | null>(null);
  const ocupantes = ref<OcupanteDelPuesto[]>(SIN_OCUPANTES);
  const puedeVerOcupantes = usarSesion().puede('planilla.puestos.aplicar');
  const carga = usarCarga(
    async () => {
      puesto.value = await apiPuestos.obtener(puestoId);
      if (puedeVerOcupantes) ocupantes.value = ordenarOcupantes(await apiPuestos.ocupantes(puestoId));
      return puesto.value;
    },
    null,
    'No se pudo cargar el puesto.',
  );
  return { puesto, ocupantes, puedeVerOcupantes, ...carga };
}

/** La ficha de un puesto con quienes lo ocupan hoy y sus cambios de estado. */
export function usarFichaDePuesto(puestoId: string) {
  const { puesto, ocupantes, puedeVerOcupantes, cargando, fallo, cargar } = usarPuestoYOcupantes(puestoId);

  /** Aplica el cambio de estado al puesto de la ficha y la vuelve a cargar si salió bien. */
  async function cambiarEstado(accion: (puesto: Puesto) => Promise<boolean>): Promise<void> {
    if (puesto.value && (await accion(puesto.value))) await cargar();
  }

  const sesion = usarSesion();
  const aplicar = usarAplicarPuesto(puesto, ocupantes, cargar);
  /** Aplicar el puesto cambia salarios: pide `puestos.aplicar` y `montos.ver`, y el puesto debe estar activo. */
  const puedeAplicar = computed(
    () =>
      sesion.puede('planilla.puestos.aplicar') && sesion.puede('planilla.montos.ver') && puesto.value?.activo === true,
  );

  return {
    puesto,
    ocupantes,
    puedeVerOcupantes,
    aplicar,
    puedeAplicar,
    cargando,
    fallo,
    avisos: computed(() => puesto.value?.avisos ?? []),
    inactivar: () => cambiarEstado(inactivarPuesto),
    reactivar: () => cambiarEstado(reactivarPuesto),
    /** @returns Si se eliminó (la ficha ya no existe: la página vuelve a la lista). */
    eliminar: async () => (puesto.value ? eliminarPuesto(puesto.value) : false),
  };
}
