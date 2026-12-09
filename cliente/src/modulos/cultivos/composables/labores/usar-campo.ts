import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { apiLabores, type CamposRecientes } from '../../servicios/labores.api';

const SIN_RECIENTES: CamposRecientes = { ciclos: [], tiposDeLabor: [] };

/** Lo que muestra una tarjeta de ciclo reciente; el porcentaje solo llega a quien ve costos. */
export function detallesDeCicloReciente(ciclo: CamposRecientes['ciclos'][number]): DetalleDeRegistro[] {
  return ciclo.porcentajeDelPresupuesto === null
    ? []
    : [{ etiqueta: 'Presupuesto usado', valor: `${formatearCantidad(ciclo.porcentajeDelPresupuesto)} %` }];
}

/** La pantalla de Campo: los ciclos abiertos que el usuario usó hace poco, para registrar sin buscar. */
export function usarCampo() {
  const { datos, cargando } = usarCarga(
    () => apiLabores.recientes(),
    SIN_RECIENTES,
    'No se pudo cargar lo que usó hace poco.',
  );
  return { ciclos: computed(() => datos.value.ciclos), cargando };
}
