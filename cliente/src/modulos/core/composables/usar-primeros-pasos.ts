import { computed, type Ref } from 'vue';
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

/** En Inicio solo sale lo que falta; lo completo se ve únicamente si la persona pidió la guía. */
export function loQueSaleEnInicio(grupos: GrupoDeLaGuia[], pedida: boolean): GrupoDeLaGuia[] {
  return pedida ? grupos : grupos.filter((grupo) => !grupo.lista);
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

type Guia = ReturnType<typeof usarGuiaDeInicio>;

/** Lo que la persona puede hacer con la guía. */
function decisiones(guia: Guia, todos: Ref<GrupoDeLaGuia[]>, nuevos: () => string[]) {
  return {
    ocultar: (grupo: string) =>
      guia.ocultar(
        grupo,
        todos.value.map((g) => g.clave),
      ),
    verNuevos: () => guia.conocer(nuevos()),
    omitir: guia.omitir,
    reanudar: guia.reanudar,
    cerrar: guia.cerrar,
  };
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
  const enInicio = (grupos: GrupoDeLaGuia[]) => loQueSaleEnInicio(grupos, guia.pedida);
  const esNuevo = (grupo: GrupoDeLaGuia) => repartidos.value.nuevos.includes(grupo.clave);

  return {
    grupos: computed(() => enInicio(repartidos.value.visibles)),
    pedida: computed(() => guia.pedida),
    /** Los avisos fiscales de todos los grupos, también de los ocultos: no dependen de lo que la persona oculte. */
    avisos: computed(() => todos.value.flatMap((grupo) => grupo.avisos)),
    nombresDeNuevos: computed(() =>
      enInicio(todos.value)
        .filter(esNuevo)
        .map((grupo) => grupo.titulo),
    ),
    ...decisiones(guia, todos, () => repartidos.value.nuevos),
  };
}
