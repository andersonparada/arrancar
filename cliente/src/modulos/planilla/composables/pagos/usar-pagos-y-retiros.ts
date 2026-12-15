import { computed, ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPagos } from '../../servicios/pagos.api';
import { apiRetiros } from '../../servicios/retiros.api';
import type { AvisoDePago, EstadoDelPago, EstadoDelRetiro, Pago, Retiro } from '../../servicios/pagos.tipos';
import { masRecientesPrimero } from './detalles-de-pago';
import { usarCustodios } from './usar-custodios';
import { usarMediosDePago } from './usar-medios-de-pago';
import { usarPermisosDePagos } from './usar-permisos-de-pagos';
import { usarRetiroNuevo } from './usar-retiro-nuevo';

const SIN_PAGOS: Pago[] = [];
const SIN_RETIROS: Retiro[] = [];

/** Las dos listas con su filtro de estado; lo más reciente primero. */
function usarListas() {
  const pagos = usarCarga(() => apiPagos.listar(), SIN_PAGOS, 'No se pudieron cargar los pagos.');
  const retiros = usarCarga(() => apiRetiros.listar(), SIN_RETIROS, 'No se pudieron cargar los retiros.');
  const estadoDePago = ref<EstadoDelPago | ''>('');
  const estadoDeRetiro = ref<EstadoDelRetiro | ''>('');
  const delEstado = <T extends { estado: string }>(lista: T[], estado: string): T[] =>
    lista.filter((registro) => !estado || registro.estado === estado);
  return {
    pagos: pagos.datos,
    retiros: retiros.datos,
    recargarRetiros: retiros.cargar,
    cargando: computed(() => pagos.cargando.value || retiros.cargando.value),
    estadoDePago,
    estadoDeRetiro,
    pagosVisibles: computed(() => masRecientesPrimero(delEstado(pagos.datos.value, estadoDePago.value))),
    retirosVisibles: computed(() => masRecientesPrimero(delEstado(retiros.datos.value, estadoDeRetiro.value))),
    retirosAbiertos: computed(() => retiros.datos.value.filter((r) => r.estado === 'abierto').length),
  };
}

/** Pagos y retiros: dos listas con su filtro de estado y la ventana para abrir un retiro. */
export function usarPagosYRetiros() {
  const listas = usarListas();
  const medios = usarMediosDePago();
  const custodios = usarCustodios();
  /** Los avisos del retiro recién abierto (p. ej. separación de funciones en Bancos): se quedan a la vista hasta cerrarlos. */
  const avisosDelRetiro = ref<AvisoDePago[]>([]);
  const alRegistrar = async (retiro: Retiro): Promise<void> => {
    avisosDelRetiro.value = retiro.avisos ?? [];
    await listas.recargarRetiros();
  };
  return {
    ...listas,
    avisosDelRetiro,
    cerrarAvisosDelRetiro: () => {
      avisosDelRetiro.value = [];
    },
    permisos: usarPermisosDePagos(),
    medios,
    custodios,
    nuevo: usarRetiroNuevo({ medios, custodios }, alRegistrar),
  };
}
