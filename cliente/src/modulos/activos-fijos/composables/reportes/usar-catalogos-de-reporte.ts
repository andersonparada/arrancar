import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiActivos, type UbicacionesDeActivos } from '../../servicios/activos.api';
import { apiClases, type Clase } from '../../servicios/clases.api';
import { apiDepreciacion, type EstadoDeDepreciacion } from '../../servicios/depreciacion.api';
import { opcionesDeMeses } from './meses';
import type { CampoDeFiltro, OpcionDeFiltro } from './tipos-de-reporte';

const SIN_UBICACIONES: UbicacionesDeActivos = { localidades: [], departamentos: [] };
const SIN_DEPRECIACION: EstadoDeDepreciacion = { siguienteMes: null, cierres: [] };

const porNombre = (a: OpcionDeFiltro, b: OpcionDeFiltro): number => a.texto.localeCompare(b.texto, 'es');
const comoOpciones = (registros: { id: string; nombre: string }[], todos: string): OpcionDeFiltro[] => [
  { valor: '', texto: todos },
  ...registros.map((registro) => ({ valor: registro.id, texto: registro.nombre })).sort(porNombre),
];

/** Pide solo lo que el usuario puede ver: sin el permiso del catálogo, ese selector no se ofrece. */
function cargaSiPuede<T>(permiso: string, obtener: () => Promise<T>, vacio: T) {
  const sesion = usarSesion();
  const puede = sesion.puede(permiso);
  return usarCarga(() => (puede ? obtener() : Promise.resolve(vacio)), vacio, 'No se pudo cargar un catálogo.');
}

/**
 * Lo que alimenta los filtros de un reporte: las clases, las localidades y departamentos (por nombre) y los meses
 * ya cerrados, que son los únicos que sirven de corte. `listo` avisa cuando todo llegó.
 */
export function usarCatalogosDeReporte() {
  const clases = cargaSiPuede('activos-fijos.clases.ver', () => apiClases.listar(), [] as Clase[]);
  const lugares = cargaSiPuede('activos-fijos.activos.ver', () => apiActivos.ubicaciones(), SIN_UBICACIONES);
  const puedeVerMeses = usarSesion().puede('activos-fijos.depreciacion.ver');
  const depreciacion = cargaSiPuede('activos-fijos.depreciacion.ver', () => apiDepreciacion.estado(), SIN_DEPRECIACION);

  const periodos = computed(() =>
    depreciacion.datos.value.cierres.filter((cierre) => cierre.estado === 'cerrado').map((cierre) => cierre.periodo),
  );
  const listo = computed(() => !clases.cargando.value && !lugares.cargando.value && !depreciacion.cargando.value);

  /** Las opciones de un selector de catálogo o de meses; sin opciones, el selector no se muestra. */
  function opcionesDe(campo: CampoDeFiltro): OpcionDeFiltro[] {
    if (campo.tipo === 'corte') return [{ valor: '', texto: 'Último mes cerrado' }, ...opcionesDeMeses(periodos.value)];
    if (campo.tipo === 'mes') return opcionesDeMeses(periodos.value);
    if (campo.catalogo === 'clase') return comoOpciones(clases.datos.value, 'Todas');
    if (campo.catalogo === 'localidad') return comoOpciones(lugares.datos.value.localidades, 'Todas');
    if (campo.catalogo === 'departamento') return comoOpciones(lugares.datos.value.departamentos, 'Todos');
    return campo.opciones ?? [];
  }

  return { periodos, listo, opcionesDe, puedeVerMeses };
}
