import { computed, reactive } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import {
  apiIntereses,
  type EstadoDeIntereses,
  type InteresesDelCliente as Intereses,
} from '../../servicios/intereses.api';
import { usarCondonacionDeInteres, usarDocumentacionDeIntereses } from './usar-acciones-de-intereses';
import { usarPactosDeInteres } from './usar-pactos-de-interes';

/** Lo que este usuario puede hacer en la página. */
function permisosDeIntereses() {
  const { puede } = usarSesion();
  return {
    documentar: puede('cuentas-por-cobrar.intereses.documentar'),
    condonar: puede('cuentas-por-cobrar.intereses.condonar'),
    pactar: puede('cuentas-por-cobrar.pactos-de-interes.crear'),
    terminar: puede('cuentas-por-cobrar.pactos-de-interes.editar'),
  };
}

/** La página de intereses de un cliente: lo corrido, sus pactos y lo que se puede hacer con cada cosa. */
export function usarInteresesDelCliente(clienteId: () => string) {
  const intereses = usarCarga<Intereses | null>(
    () => apiIntereses.delCliente(clienteId()),
    null,
    'No se pudieron calcular los intereses.',
  );
  const estado = usarCarga<EstadoDeIntereses | null>(
    () => apiIntereses.estado(),
    null,
    'No se pudo revisar el interés por mora.',
  );
  const datos = () => intereses.datos.value;
  return reactive({
    intereses,
    referencia: computed(() => estado.datos.value?.referencia ?? null),
    documentacion: usarDocumentacionDeIntereses(datos, intereses.cargar),
    condonacion: usarCondonacionDeInteres(intereses.cargar),
    pactos: usarPactosDeInteres(clienteId, intereses.cargar),
    permisos: permisosDeIntereses(),
  });
}
