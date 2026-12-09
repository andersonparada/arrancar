import { computed, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCiclos, type Ciclo } from '../../servicios/ciclos.api';
import { usarCostosDelCiclo } from '../labores/usar-costos-del-ciclo';
import { usarLabores } from '../labores/usar-labores';
import { usarPresupuesto } from '../presupuesto/usar-presupuesto';
import { usarAccionesDeCiclo } from './usar-acciones-de-ciclo';

/** Quién mira la ficha: qué pestañas le tocan. El presupuesto y los costos son dinero: solo con `costos.ver`. */
export interface QuienMiraElCiclo {
  veCostos: boolean;
  veLabores: boolean;
}

/** Las pestañas de la ficha según lo que el usuario puede ver. */
export function pestanasDeCiclo({ veCostos, veLabores }: QuienMiraElCiclo): { clave: string; texto: string }[] {
  return [
    { clave: 'resumen', texto: 'Resumen' },
    ...(veLabores ? [{ clave: 'labores', texto: 'Labores' }] : []),
    ...(veCostos ? [{ clave: 'presupuesto', texto: 'Presupuesto' }] : []),
    ...(veCostos ? [{ clave: 'costos', texto: 'Costos' }] : []),
  ];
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
  const veLabores = sesion.puede('cultivos.labores.ver');

  return {
    ciclo,
    cargando,
    fallo,
    veCostos,
    pestanas: pestanasDeCiclo({ veCostos, veLabores }),
    pestana: ref('resumen'),
    abierto: computed(() => ciclo.value?.estado === 'planificado' || ciclo.value?.estado === 'en_curso'),
    acciones: usarAccionesDeCiclo(ciclo, cargar),
    presupuesto: veCostos ? usarPresupuesto(cicloId) : null,
    labores: veLabores ? usarLabores(cicloId) : null,
    costos: veCostos ? usarCostosDelCiclo(cicloId) : null,
  };
}
