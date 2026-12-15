import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiConceptos, type Concepto } from '../../servicios/conceptos.api';
import { SIN_FILTROS, filtrarConceptos, ordenarConceptos, type FiltrosDeConceptos } from './filtros-de-conceptos';

const SIN_REGISTROS: Concepto[] = [];

/** Eliminar un concepto: pide confirmación y, si el servidor lo rechaza (p. ej. está en uso), dice cómo seguir. */
function usarEliminacion(cargar: () => Promise<void>) {
  const avisos = usarAvisos();

  async function eliminar(concepto: Concepto): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar concepto',
      mensaje:
        `¿Eliminar el concepto «${concepto.nombre}» (${concepto.codigo})? Se borra del catálogo y no se puede deshacer. ` +
        'Si ya se usó en condiciones o fórmulas, el sistema no lo permite: en ese caso inactívelo desde «Editar».',
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado) return;
    try {
      await apiConceptos.eliminar(concepto.id);
      avisos.exito('Concepto eliminado.');
      await cargar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo eliminar el concepto.');
    }
  }

  return { eliminar };
}

/** Los conceptos de la empresa: listarlos con filtros, eliminarlos y llevarlos a Excel. */
export function usarConceptos() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiConceptos.listar(), SIN_REGISTROS, 'No se pudieron cargar los conceptos.');
  const filtros = ref<FiltrosDeConceptos>({ ...SIN_FILTROS });
  const visibles = computed(() => ordenarConceptos(filtrarConceptos(registros.value, filtros.value)));
  const intercambio = usarIntercambio(apiConceptos.intercambio, cargar);

  return { registros, visibles, filtros, cargando, cargar, intercambio, ...usarEliminacion(cargar) };
}
