import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiConceptos } from '../../servicios/conceptos.api';
import { apiGruposDePago } from '../../servicios/grupos-de-pago.api';
import { apiPuestos } from '../../servicios/puestos.api';
import { apiReferenciasDePlanilla } from '../../servicios/referencias-de-planilla.api';
import { apiTrabajadores } from '../../servicios/trabajadores.api';

/** Pide una lista solo si el usuario puede verla; sin el permiso queda vacía. */
function lista<T>(permiso: string, traer: () => Promise<T[]>, nombreDeLaLista: string) {
  const puede = usarSesion().puede(permiso);
  return usarCarga<T[]>(async () => (puede ? traer() : []), [], `No se pudieron cargar ${nombreDeLaLista}.`);
}

/** Las listas del formulario de una cuadrilla; cada una pide el `.ver` de lo que lista. */
export function usarListasDeCuadrilla() {
  const listas = {
    localidades: lista('empresas.localidades.ver', () => apiReferenciasDePlanilla.localidades(), 'las localidades'),
    grupos: lista('planilla.grupos-de-pago.ver', () => apiGruposDePago.listar(), 'los grupos de pago'),
    puestos: lista('planilla.puestos.ver', () => apiPuestos.listar(), 'los puestos'),
    trabajadores: lista('planilla.trabajadores.ver', () => apiTrabajadores.listar(), 'los trabajadores'),
    conceptos: lista('planilla.conceptos.ver', () => apiConceptos.listar(), 'los conceptos'),
    terceros: lista('terceros.ver', () => apiReferenciasDePlanilla.tercerosActivos(), 'los terceros'),
  };
  return {
    localidades: listas.localidades.datos,
    grupos: listas.grupos.datos,
    puestos: listas.puestos.datos,
    trabajadores: listas.trabajadores.datos,
    conceptos: listas.conceptos.datos,
    terceros: listas.terceros.datos,
    cargando: computed(() => Object.values(listas).some((l) => l.cargando.value)),
  };
}
