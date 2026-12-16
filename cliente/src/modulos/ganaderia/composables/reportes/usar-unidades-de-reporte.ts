import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { unidadDePesoValida } from '../animales/conversion-de-peso';
import { unidadDeLecheValida } from '../leche/unidad-de-leche';
import type { UnidadesDeReporte } from './unidades-de-reporte';

/** Las unidades de peso y de leche de la empresa para armar las vistas de los reportes. */
export function usarUnidadesDeReporte() {
  const sesion = usarSesion();
  return computed<UnidadesDeReporte>(() => ({
    peso: unidadDePesoValida(sesion.config('ganaderia.unidades.peso_para_mostrar', 'lb')),
    leche: unidadDeLecheValida(
      sesion.config('ganaderia.unidades.leche_para_mostrar', 'litro'),
      sesion.config('ganaderia.unidades.litros_por_botella', 0.75),
    ),
  }));
}
