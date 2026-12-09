import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { ESPECIES_POR_OMISION, type Especie } from './especies';

/** Las especies que la empresa maneja (`ganaderia.especies.habilitadas`, en la configuración pública de la sesión). */
export function usarEspeciesHabilitadas() {
  const sesion = usarSesion();
  return computed(() => sesion.config<Especie[]>('ganaderia.especies.habilitadas', ESPECIES_POR_OMISION));
}
