import { computed } from 'vue';
import { modulosCliente } from '@/modulos/indice';
import { usarGuiaDeInicio } from '../almacenes/guia-de-inicio';
import { usarSesion } from '../almacenes/sesion';
import { gruposNuevos, type EstadoDeLaGuia } from '../ayuda/estado-de-la-guia';
import {
  avanceComoMapa,
  hayPasosPosibles,
  juntarPasos,
  nombresDeModulosActivos,
  type EntornoDeLaGuia,
  type GrupoDeLaGuia,
} from '../ayuda/juntar-pasos';
import { apiPuestaEnMarcha, type AvanceDePuestaEnMarcha } from '../servicios/puesta-en-marcha.api';
import { usarCarga } from './usar-carga';

type Sesion = ReturnType<typeof usarSesion>;

/** Lo que hace falta de la sesión y de lo que la persona decidió para armar la guía. */
function entornoDeLaGuia(sesion: Sesion, estado: EstadoDeLaGuia, avance: AvanceDePuestaEnMarcha | null) {
  return {
    puede: sesion.puede,
    moduloActivo: sesion.moduloActivo,
    empresaId: sesion.empresa?.id ?? null,
    avance: avance ? avanceComoMapa(avance.pasos) : null,
    estado,
    contacto: sesion.config<string | undefined>('core.ayuda.contacto_de_soporte', undefined),
    nombresDeModulos: nombresDeModulosActivos(modulosCliente, sesion.moduloActivo),
  } satisfies EntornoDeLaGuia;
}

/** De todos los grupos, los que se ven y los nuevos que solo se anuncian, según lo que la persona ocultó. */
export function repartirGrupos(todos: GrupoDeLaGuia[], estado: EstadoDeLaGuia) {
  const nuevos = gruposNuevos(
    estado,
    todos.map((grupo) => grupo.clave),
  );
  const visibles = todos.filter((grupo) => !estado.ocultos.includes(grupo.clave) && !nuevos.includes(grupo.clave));
  return { nuevos, visibles };
}

/** Pide el avance al servidor al abrir Inicio, solo si hay algún paso que la persona pueda ver. */
function usarAvance(sesion: Sesion) {
  const hayPasos = computed(
    () => sesion.config('core.ayuda.mostrar_primeros_pasos', true) === true && hayPasosPosibles(modulosCliente, sesion),
  );
  const carga = usarCarga(
    async () => (hayPasos.value ? await apiPuestaEnMarcha.avance() : null),
    null,
    'No se pudo revisar el avance de su puesta en marcha.',
  );
  return { hayPasos, ...carga };
}

/** La guía «Primeros pasos» de Inicio: qué grupos se ven, cuáles son nuevos y lo que la persona puede hacer con ellos. */
export function usarPrimerosPasos() {
  const sesion = usarSesion();
  const guia = usarGuiaDeInicio();
  const { hayPasos, datos, cargando } = usarAvance(sesion);

  /** Mientras llega el avance no se muestra nada: así la guía no aparece sin casillas y luego cambia. */
  const todos = computed(() =>
    !hayPasos.value || cargando.value
      ? []
      : juntarPasos(modulosCliente, entornoDeLaGuia(sesion, guia.estado, datos.value)),
  );
  const repartidos = computed(() => repartirGrupos(todos.value, guia.estado));
  const nuevos = computed(() => repartidos.value.nuevos);
  const claves = computed(() => todos.value.map((g) => g.clave));

  return {
    grupos: computed(() => repartidos.value.visibles),
    /** Los avisos fiscales de todos los grupos, también de los ocultos: no dependen de lo que la persona oculte. */
    avisos: computed(() => todos.value.flatMap((grupo) => grupo.avisos)),
    nombresDeNuevos: computed(() =>
      todos.value.filter((grupo) => nuevos.value.includes(grupo.clave)).map((grupo) => grupo.titulo),
    ),
    ocultar: (grupo: string) => guia.ocultar(grupo, claves.value),
    verNuevos: () => guia.conocer(nuevos.value),
    omitir: guia.omitir,
    reanudar: guia.reanudar,
  };
}
