import { computed, onUnmounted, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import {
  apiProteccionDeMaternidad as api,
  type SeccionDeProteccion,
} from '../../servicios/proteccion-de-maternidad.api';
import { usarCambioConVentana } from '../trabajadores/usar-cambio-con-ventana';
import {
  anulacionAbierta,
  anulacionCerrada,
  autorizacionAbierta,
  cierreAbierto,
  autorizacionCerrada,
  cierreCerrado,
  datosDeAutorizacion,
} from './edicion-de-acciones-de-proteccion';
import {
  conFinDeLactanciaPropuesto,
  proteccionNueva,
  proteccionParaCorregir,
  correccionDeProteccion,
  datosDeProteccion,
  proteccionCerrada,
} from './edicion-de-proteccion';

const SECCION_VACIA: SeccionDeProteccion = { protecciones: [], mesesDeLactanciaPropuestos: null };

/** Las ventanas de la sección: registrar o corregir, cerrar, anular y anotar la autorización. */
function usarVentanasDeProteccion(trabajadorId: string, recargar: () => Promise<void>) {
  return {
    registro: usarCambioConVentana(
      proteccionCerrada,
      (e) =>
        e.id === null
          ? api.registrar(trabajadorId, datosDeProteccion(e))
          : api.corregir(trabajadorId, e.id, correccionDeProteccion(e)),
      { exito: 'Datos guardados.', recargar },
    ),
    cierre: usarCambioConVentana(cierreCerrado, (e) => api.cerrar(trabajadorId, e.id, e.fecha), {
      exito: 'Protección cerrada.',
      recargar,
    }),
    anulacion: usarCambioConVentana(anulacionCerrada, (e) => api.anular(trabajadorId, e.id, e.motivo.trim()), {
      exito: 'Registro anulado.',
      recargar,
    }),
    autorizacion: usarCambioConVentana(
      autorizacionCerrada,
      (e) => api.autorizar(trabajadorId, e.id, datosDeAutorizacion(e)),
      { exito: 'Autorización anotada.', recargar },
    ),
  };
}

/** Lo que abre cada ventana: la de registrar sale vacía y las demás parten del registro que se eligió. */
function abridoresDeProteccion(
  ventanas: ReturnType<typeof usarVentanasDeProteccion>,
  protecciones: () => SeccionDeProteccion['protecciones'],
) {
  return {
    abrirRegistro: () => ventanas.registro.abrir(proteccionNueva()),
    abrirCorreccion: (id: string) => {
      const existente = protecciones().find((p) => p.id === id);
      if (existente) ventanas.registro.abrir(proteccionParaCorregir(existente));
    },
    abrirCierre: (id: string) => ventanas.cierre.abrir(cierreAbierto(id)),
    abrirAnulacion: (id: string) => ventanas.anulacion.abrir(anulacionAbierta(id)),
    abrirAutorizacion: (id: string) => ventanas.autorizacion.abrir(autorizacionAbierta(id)),
  };
}

/** Al anotar el parto real, la ventana propone el fin de la lactancia con los meses del servidor. */
function proponerElFinDeLaLactancia(
  registro: ReturnType<typeof usarVentanasDeProteccion>['registro'],
  meses: { value: number | null },
): void {
  watch(
    () => registro.edicion.value.fechaRealDeParto,
    () => {
      if (!registro.edicion.value.abierta) return;
      registro.edicion.value = conFinDeLactanciaPropuesto(registro.edicion.value, meses.value);
    },
  );
}

/**
 * La sección «Embarazo y lactancia» de la ficha. Es un dato de salud: se pide solo si hay permiso de verla, vive solo en
 * memoria mientras la ficha está abierta y se descarta al salir (no se guarda en ningún almacenamiento).
 */
export function usarProteccionDeMaternidad(trabajadorId: string, puedeVer: boolean) {
  const carga = usarCarga(
    async () => (puedeVer ? api.obtener(trabajadorId) : SECCION_VACIA),
    SECCION_VACIA,
    'No se pudo cargar la sección de embarazo y lactancia.',
  );
  onUnmounted(() => (carga.datos.value = SECCION_VACIA));
  const ventanas = usarVentanasDeProteccion(trabajadorId, carga.cargar);
  const meses = computed(() => carga.datos.value.mesesDeLactanciaPropuestos);
  proponerElFinDeLaLactancia(ventanas.registro, meses);
  return {
    ...ventanas,
    ...abridoresDeProteccion(ventanas, () => carga.datos.value.protecciones),
    protecciones: computed(() => carga.datos.value.protecciones),
    mesesPropuestos: meses,
    cargando: carga.cargando,
    fallo: carga.fallo,
  };
}
