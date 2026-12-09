import { computed, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCiclos, type Ciclo } from '../../servicios/ciclos.api';
import { usarPresupuesto } from '../presupuesto/usar-presupuesto';
import { usarAccionesDeCiclo } from './usar-acciones-de-ciclo';

/** Las pestañas de la ficha; el presupuesto es dinero y solo lo ve quien puede ver costos. */
export function pestanasDeCiclo(veCostos: boolean): { clave: string; texto: string }[] {
  const resumen = { clave: 'resumen', texto: 'Resumen' };
  return veCostos ? [resumen, { clave: 'presupuesto', texto: 'Presupuesto' }] : [resumen];
}

/** La ficha de un ciclo: sus datos, su resumen, su presupuesto y registrar la siembra o anularlo. */
export function usarFichaDeCiclo(cicloId: string) {
  const sesion = usarSesion();
  const {
    datos: ciclo,
    cargando,
    fallo,
    cargar,
  } = usarCarga(() => apiCiclos.obtener(cicloId), null as Ciclo | null, 'No se pudo cargar el ciclo.');
  const veCostos = sesion.puede('cultivos.costos.ver');

  return {
    ciclo,
    cargando,
    fallo,
    veCostos,
    pestanas: pestanasDeCiclo(veCostos),
    pestana: ref('resumen'),
    abierto: computed(() => ciclo.value?.estado === 'planificado' || ciclo.value?.estado === 'en_curso'),
    acciones: usarAccionesDeCiclo(ciclo, cargar),
    presupuesto: veCostos ? usarPresupuesto(cicloId) : null,
  };
}
