import { ref, type Ref } from 'vue';

/** Lo que muestra una pantalla de reporte mientras pide sus datos. */
export interface EstadoDeConsulta<R> {
  datos: Ref<R | null>;
  cargando: Ref<boolean>;
  errorDeConsulta: Ref<string>;
}

export interface OpcionesDeConsulta<F, R> {
  /** Qué corregir en el filtro; vacío si sirve. */
  errorDelFiltro: (filtros: F) => string | undefined;
  pedir: (filtros: F) => Promise<R>;
  mensajeDeFallo: string;
}

const mensajeDe = (error: unknown, respaldo: string): string => (error instanceof Error ? error.message : respaldo);

/** Un estado vacío listo para la pantalla; `cargando` empieza en verdadero porque se pide al abrir. */
export function estadoDeConsultaNuevo<R>(): EstadoDeConsulta<R> {
  return { datos: ref<R | null>(null) as Ref<R | null>, cargando: ref(true), errorDeConsulta: ref('') };
}

/** Pide una vez y guarda el resultado solo si la consulta sigue vigente (no llegó otra después). */
async function pedirSiVigente<F, R>(
  pedido: { filtros: F; estado: EstadoDeConsulta<R>; opciones: OpcionesDeConsulta<F, R> },
  vigente: () => boolean,
): Promise<void> {
  const { filtros, estado, opciones } = pedido;
  estado.cargando.value = true;
  try {
    const datos = await opciones.pedir(filtros);
    if (vigente()) estado.datos.value = datos;
  } catch (error) {
    if (!vigente()) return;
    estado.datos.value = null;
    estado.errorDeConsulta.value = mensajeDe(error, opciones.mensajeDeFallo);
  } finally {
    if (vigente()) estado.cargando.value = false;
  }
}

/**
 * Pide los datos con el filtro de ese momento. La respuesta o el error de una consulta que ya quedó vieja se
 * descartan; un filtro inválido o una consulta fallida borran lo anterior para no mostrar ni imprimir datos de otro
 * mes u otra moneda.
 */
export function cargadorDeConsulta<F, R>(
  filtros: F,
  estado: EstadoDeConsulta<R>,
  opciones: OpcionesDeConsulta<F, R>,
): () => Promise<void> {
  let consulta = 0;
  return async () => {
    const numero = ++consulta;
    estado.errorDeConsulta.value = '';
    if (!opciones.errorDelFiltro(filtros))
      return pedirSiVigente({ filtros, estado, opciones }, () => numero === consulta);
    estado.datos.value = null;
    estado.cargando.value = false;
  };
}
