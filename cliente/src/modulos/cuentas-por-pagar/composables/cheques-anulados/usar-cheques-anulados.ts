import { computed, ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarAccionConMotivo } from '../usar-baja-con-motivo';
import { apiChequesAnulados } from '../../servicios/cheques-anulados.api';
import type { BandejaDeChequesAnulados } from '../../servicios/tipos-de-cheques-anulados';
import { usarProveedoresElegibles } from './usar-proveedores-elegibles';
import { usarVentanaDeDescartar } from './usar-ventana-de-descartar';
import { usarVentanaDeReconocer } from './usar-ventana-de-reconocer';

export type PestanaDeLaBandeja = 'pendientes' | 'decididos';

const VACIA: BandejaDeChequesAnulados = { pendientes: [], decididas: [] };

/** La bandeja de cheques de apertura anulados: sus dos pestañas y las ventanas de reconocer, descartar y deshacer. */
export function usarChequesAnulados() {
  const pestana = ref<PestanaDeLaBandeja>('pendientes');
  const {
    datos,
    cargando,
    cargar: recargar,
  } = usarCarga(
    () => apiChequesAnulados.listar(pestana.value),
    VACIA,
    'No se pudo cargar la bandeja de cheques anulados.',
  );
  watch(pestana, recargar);
  const proveedores = usarProveedoresElegibles();
  const reconocer = usarVentanaDeReconocer(recargar, proveedores.asegurar, proveedores.nombreDe);
  const descartar = usarVentanaDeDescartar(recargar, proveedores.asegurar);
  const deshacer = usarAccionConMotivo(
    (id, motivo) => apiChequesAnulados.deshacer(id, motivo),
    'Decisión deshecha: el cheque volvió a la lista de pendientes.',
    recargar,
  );
  const hayDatos = computed(() => datos.value.pendientes.length + datos.value.decididas.length > 0);
  return { pestana, datos, cargando, hayDatos, proveedores, reconocer, descartar, deshacer };
}
