import { computed, ref, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { PantallaDelDia } from '../../servicios/dias-de-cuadrilla.tipos';
import { tiraDeLaSemana } from './semana-del-dia';

/** La tira de la semana: qué días están anotados y cuáles tienen algo pendiente. */
export function usarSemanaDelDia(pantalla: Ref<PantallaDelDia | null>, guardado: Ref<unknown>) {
  const ve = usarSesion().puede('planilla.dias-de-cuadrilla.ver');
  const conPendientes = ref<ReadonlySet<string>>(new Set());

  async function cargar(): Promise<void> {
    if (!ve || !pantalla.value) return;
    // Sin señal la tira sigue sirviendo: solo no marca los pendientes.
    const pendientes = await apiDiasDeCuadrilla.pendientes().catch(() => null);
    if (pendientes) conPendientes.value = new Set(pendientes.porAtender.map((p) => p.diaId));
  }
  watch([pantalla, guardado], cargar);

  return computed(() => (pantalla.value ? tiraDeLaSemana(pantalla.value, conPendientes.value) : []));
}
