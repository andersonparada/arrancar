import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { apiLabores, type CamposRecientes } from '../../servicios/labores.api';
import { usarAvisoDeGanado } from '../destinos/usar-aviso-de-ganado';

const SIN_RECIENTES: CamposRecientes = { ciclos: [], tiposDeLabor: [], bodegas: [] };

/** Lo que muestra una tarjeta de ciclo reciente; el porcentaje solo llega a quien ve costos. */
export function detallesDeCicloReciente(ciclo: CamposRecientes['ciclos'][number]): DetalleDeRegistro[] {
  return ciclo.porcentajeDelPresupuesto === null
    ? []
    : [{ etiqueta: 'Presupuesto usado', valor: `${formatearCantidad(ciclo.porcentajeDelPresupuesto)} %` }];
}

/** La pantalla de Campo (sin `labores.ver` no se piden los recientes: el servidor los negaría): los ciclos abiertos que el usuario usó hace poco, para registrar sin buscar. */
export function usarCampo() {
  const sesion = usarSesion();
  const { datos, cargando } = usarCarga(
    () => (sesion.puede('cultivos.labores.ver') ? apiLabores.recientes() : Promise.resolve(SIN_RECIENTES)),
    SIN_RECIENTES,
    'No se pudo cargar lo que usó hace poco.',
  );
  usarAvisoDeGanado();
  return { ciclos: computed(() => datos.value.ciclos), cargando };
}
