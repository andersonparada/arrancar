import { computed, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCiclos, type Ciclo } from '../../servicios/ciclos.api';
import { usarAplicaciones } from '../aplicaciones/usar-aplicaciones';
import { usarDivisiones } from '../divisiones/usar-divisiones';
import { usarCostosDelCiclo } from '../labores/usar-costos-del-ciclo';
import { usarLabores } from '../labores/usar-labores';
import { usarPresupuesto } from '../presupuesto/usar-presupuesto';
import { usarAccionesDeCiclo } from './usar-acciones-de-ciclo';

/** Quién mira la ficha: qué pestañas le tocan. El presupuesto y los costos son dinero: solo con `costos.ver`. */
export interface QuienMiraElCiclo {
  veCostos: boolean;
  veLabores: boolean;
  veAplicaciones: boolean;
}

/** Las pestañas de la ficha según lo que el usuario puede ver. */
export function pestanasDeCiclo({
  veCostos,
  veLabores,
  veAplicaciones,
}: QuienMiraElCiclo): { clave: string; texto: string }[] {
  return [
    { clave: 'resumen', texto: 'Resumen' },
    ...(veLabores ? [{ clave: 'labores', texto: 'Labores' }] : []),
    ...(veAplicaciones ? [{ clave: 'insumos', texto: 'Insumos' }] : []),
    ...(veCostos ? [{ clave: 'presupuesto', texto: 'Presupuesto' }] : []),
    ...(veCostos ? [{ clave: 'costos', texto: 'Costos' }] : []),
    ...(veCostos ? [{ clave: 'divisiones', texto: 'Divisiones' }] : []),
  ];
}

const usarCiclo = (cicloId: string) =>
  usarCarga(() => apiCiclos.obtener(cicloId), null as Ciclo | null, 'No se pudo cargar el ciclo.');

/** El presupuesto y los costos (solo con `costos.ver`) y cómo pedirlos de nuevo junto con la ficha: dividir o deshacer mueve dinero entre ciclos. */
function usarDineroDelCiclo(entrada: { cicloId: string; veCostos: boolean; recargarFicha: () => Promise<void> }) {
  const { cicloId, veCostos, recargarFicha } = entrada;
  const presupuesto = veCostos ? usarPresupuesto(cicloId) : null;
  const costos = veCostos ? usarCostosDelCiclo(cicloId) : null;
  const recargarTodo = async () => {
    await Promise.all([recargarFicha(), presupuesto?.cargar(), costos?.cargar()]);
  };
  return { presupuesto, costos, recargarTodo };
}

/** La ficha de un ciclo: sus datos, su resumen, su presupuesto, sus divisiones y registrar la siembra, dividirlo o anularlo. */
export function usarFichaDeCiclo(cicloId: string) {
  const sesion = usarSesion();
  const { datos: ciclo, cargando, fallo, cargar } = usarCiclo(cicloId);
  const [veCostos, veLabores, veAplicaciones] = ['costos', 'labores', 'aplicaciones'].map((clave) =>
    sesion.puede(`cultivos.${clave}.ver`),
  ) as [boolean, boolean, boolean];
  const { presupuesto, costos, recargarTodo } = usarDineroDelCiclo({ cicloId, veCostos, recargarFicha: cargar });
  const divisiones = usarDivisiones(cicloId, ciclo, recargarTodo);

  return {
    ciclo,
    cargando,
    fallo,
    veCostos,
    pestanas: pestanasDeCiclo({ veCostos, veLabores, veAplicaciones }),
    pestana: ref('resumen'),
    abierto: computed(() => ciclo.value?.estado === 'planificado' || ciclo.value?.estado === 'en_curso'),
    acciones: usarAccionesDeCiclo(ciclo, cargar),
    divisiones,
    presupuesto,
    labores: veLabores ? usarLabores(cicloId) : null,
    aplicaciones: veAplicaciones ? usarAplicaciones(cicloId) : null,
    costos,
  };
}
