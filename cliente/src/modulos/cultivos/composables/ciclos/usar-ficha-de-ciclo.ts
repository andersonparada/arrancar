import { computed, ref, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCiclos, type Ciclo } from '../../servicios/ciclos.api';
import { usarSaldoInicial } from '../carga-inicial/usar-saldo-inicial';
import { usarAplicaciones } from '../aplicaciones/usar-aplicaciones';
import { usarCosechas } from '../cosechas/usar-cosechas';
import { usarDivisiones } from '../divisiones/usar-divisiones';
import { usarCostosDelCiclo } from '../labores/usar-costos-del-ciclo';
import { usarLabores } from '../labores/usar-labores';
import { usarPerdidas } from '../perdidas/usar-perdidas';
import { usarPresupuesto } from '../presupuesto/usar-presupuesto';
import { usarCierreVigente } from '../cierres/usar-cierre-vigente';
import { usarAccionesDeCierre } from '../cierres/usar-cierre-de-ciclo';
import { usarAccionesDeCiclo } from './usar-acciones-de-ciclo';

/** Quién mira la ficha: qué pestañas le tocan. El presupuesto y los costos son dinero: solo con `costos.ver`. */
export interface QuienMiraElCiclo {
  veCostos: boolean;
  veLabores: boolean;
  veAplicaciones: boolean;
  veCosechas: boolean;
  vePerdidas: boolean;
  /** El ciclo está cerrado y el usuario ve costos: se agrega la pestaña «Cierre». */
  veCierre?: boolean;
  /** Hay algo que ver o anotar de lo gastado antes de empezar: se agrega la pestaña «Ya gastado». */
  veGastado?: boolean;
}

/** Las pestañas de la ficha según lo que el usuario puede ver; «Resumen» siempre y «Cierre» al final. */
export function pestanasDeCiclo(quien: QuienMiraElCiclo): { clave: string; texto: string }[] {
  const { veCostos, veLabores, veAplicaciones, veCosechas, vePerdidas, veCierre = false, veGastado = false } = quien;
  const candidatas: Array<[boolean, string, string]> = [
    [true, 'resumen', 'Resumen'],
    [veGastado, 'gastado', 'Ya gastado'],
    [veLabores, 'labores', 'Labores'],
    [veAplicaciones, 'insumos', 'Insumos'],
    [veCosechas, 'cosechas', 'Cosechas'],
    [vePerdidas, 'perdidas', 'Pérdidas'],
    [true, 'produccion', 'Producción esperada'],
    [veCostos, 'presupuesto', 'Presupuesto'],
    [veCostos, 'costos', 'Costos'],
    [veCostos, 'divisiones', 'Divisiones'],
    [veCierre, 'cierre', 'Cierre'],
  ];
  return candidatas.filter(([visible]) => visible).map(([, clave, texto]) => ({ clave, texto }));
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

/** Qué puede ver el usuario de lo que cuelga del ciclo. */
function quienMira(puede: (permiso: string) => boolean): QuienMiraElCiclo {
  const ve = (clave: string) => puede(`cultivos.${clave}.ver`);
  return {
    veCostos: ve('costos'),
    veLabores: ve('labores'),
    veAplicaciones: ve('aplicaciones'),
    veCosechas: ve('cosechas'),
    vePerdidas: ve('perdidas'),
  };
}

/** Las listas del ciclo que muestran sus pestañas; cada una solo si el usuario puede verla. */
function usarListasDelCiclo(cicloId: string, quien: QuienMiraElCiclo) {
  return {
    labores: quien.veLabores ? usarLabores(cicloId) : null,
    aplicaciones: quien.veAplicaciones ? usarAplicaciones(cicloId) : null,
    cosechas: quien.veCosechas ? usarCosechas(cicloId) : null,
    perdidas: quien.vePerdidas ? usarPerdidas(cicloId) : null,
  };
}

/** Cerrar y reabrir el ciclo, y el cierre vigente que muestra su pestaña; cerrar o reabrir mueve dinero: recarga todo. */
function usarCierresDelCiclo(entrada: {
  ciclo: Ref<Ciclo | null>;
  pestana: Ref<string>;
  recargar: () => Promise<void>;
}) {
  const { ciclo, pestana, recargar } = entrada;
  return { cierreVigente: usarCierreVigente(ciclo, pestana), cierres: usarAccionesDeCierre(ciclo, recargar) };
}

/** «Ya gastado»; al entrar a su pestaña se vuelve a leer, por si una cosecha o un cierre cambiaron lo que se puede. */
function usarGastadoDelCiclo(entrada: {
  cicloId: string;
  ciclo: Ref<Ciclo | null>;
  pestana: Ref<string>;
  recargar: () => Promise<void>;
}) {
  const { cicloId, ciclo, pestana, recargar } = entrada;
  const saldo = usarSaldoInicial({ cicloId, nombre: () => ciclo.value?.nombre ?? '', recargar });
  watch(pestana, (actual) => actual === 'gastado' && void saldo?.refrescar());
  return saldo;
}

/** La ficha de un ciclo: sus datos, su resumen, su presupuesto, sus divisiones y registrar la siembra, dividirlo, cerrarlo o anularlo. */
export function usarFichaDeCiclo(cicloId: string) {
  const quien = quienMira(usarSesion().puede);
  const { datos: ciclo, cargando, fallo, cargar } = usarCiclo(cicloId);
  const { presupuesto, costos, recargarTodo } = usarDineroDelCiclo({
    cicloId,
    veCostos: quien.veCostos,
    recargarFicha: cargar,
  });
  const pestana = ref('resumen');
  const veCierre = computed(() => quien.veCostos && ciclo.value?.estado === 'cerrado');
  const saldo = usarGastadoDelCiclo({ cicloId, ciclo, pestana, recargar: recargarTodo });
  const extras = () => ({ veCierre: veCierre.value, veGastado: saldo?.ofrecido.value ?? false });

  return {
    ...{ ciclo, cargando, fallo, pestana, veCostos: quien.veCostos, presupuesto, costos, saldo },
    pestanas: computed(() => pestanasDeCiclo({ ...quien, ...extras() })),
    ...usarCierresDelCiclo({ ciclo, pestana, recargar: recargarTodo }),
    abierto: computed(() => ciclo.value?.estado === 'planificado' || ciclo.value?.estado === 'en_curso'),
    acciones: usarAccionesDeCiclo(ciclo, cargar),
    divisiones: usarDivisiones(cicloId, ciclo, recargarTodo),
    ...usarListasDelCiclo(cicloId, quien),
  };
}
