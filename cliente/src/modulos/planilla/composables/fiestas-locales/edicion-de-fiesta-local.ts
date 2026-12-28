import { numeroONulo, textoDeEdicion, textoONulo, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type {
  DatosDeFiestaLocal,
  FiestaLocal,
  LocalidadParaFiesta,
  RepeticionDeFiesta,
} from '../../servicios/fiestas-locales.api';
import { hoyEnIso } from '../labores/formatos';

export const OPCIONES_DE_REPETICION: Record<RepeticionDeFiesta, string> = {
  anual: 'Todos los años (mismo mes y día)',
  unica: 'Una fecha concreta (fiesta movible)',
};

export const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** Lo que muestra cada campo de la ventana mientras se edita una fiesta local. */
export interface EdicionDeFiestaLocal {
  abierta: boolean;
  id: string | null;
  localidadId: string | null;
  /** Para conservar la localidad en el selector aunque la persona no pueda ver la lista de localidades. */
  localidadNombre: string;
  nombre: string;
  repeticion: RepeticionDeFiesta;
  /** El número del mes como texto, porque así lo da el selector. */
  mes: string | null;
  dia: string;
  fecha: string;
  medioDia: boolean;
  activo: boolean;
}

const FIESTA_NUEVA: Omit<EdicionDeFiestaLocal, 'abierta' | 'id'> = {
  localidadId: null,
  localidadNombre: '',
  nombre: '',
  repeticion: 'anual',
  mes: null,
  dia: '',
  fecha: '',
  medioDia: false,
  activo: true,
};

/** La ventana abierta con los datos de la fiesta, o vacía si es nueva. */
export function edicionDe(fiesta?: FiestaLocal): EdicionDeFiestaLocal {
  if (!fiesta) return { abierta: true, id: null, ...FIESTA_NUEVA };
  return {
    abierta: true,
    id: fiesta.id,
    localidadId: fiesta.localidadId,
    localidadNombre: fiesta.localidadNombre,
    nombre: fiesta.nombre,
    repeticion: fiesta.repeticion,
    mes: fiesta.mes === null ? null : String(fiesta.mes),
    dia: textoDeEdicion(fiesta.dia),
    fecha: textoDeEdicion(fiesta.fecha),
    medioDia: fiesta.medioDia,
    activo: fiesta.activo,
  };
}

/** Lo que se manda: una fiesta anual lleva mes y día; la de una sola fecha, la fecha. */
export function datosDeFiestaLocal(edicion: EdicionDeFiestaLocal): DatosDeFiestaLocal {
  const anual = edicion.repeticion === 'anual';
  return {
    localidadId: edicion.localidadId ?? '',
    nombre: edicion.nombre.trim(),
    repeticion: edicion.repeticion,
    mes: anual ? numeroONulo(edicion.mes) : null,
    dia: anual ? numeroONulo(edicion.dia) : null,
    fecha: anual ? null : textoONulo(edicion.fecha),
    medioDia: edicion.medioDia,
    activo: edicion.activo,
  };
}

/** Las localidades por nombre; la que ya tiene la fiesta se conserva aunque esté inactiva o no se pueda ver la lista. */
export function opcionesDeLocalidades(
  localidades: LocalidadParaFiesta[],
  actual: EdicionDeFiestaLocal,
): OpcionDeRegistro[] {
  const opciones = localidades
    .filter((localidad) => localidad.activo || localidad.id === actual.localidadId)
    .map((localidad) => ({ valor: localidad.id as string | null, texto: localidad.nombre }));
  const yaEsta = opciones.some((opcion) => opcion.valor === actual.localidadId);
  if (actual.localidadId !== null && !yaEsta)
    opciones.push({ valor: actual.localidadId, texto: actual.localidadNombre });
  const ordenadas = opciones.sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
  return [{ valor: null, texto: 'Elija una localidad' }, ...ordenadas];
}

/** Las opciones de mes, en el orden del calendario. */
export const opcionesDeMes = (): OpcionDeRegistro[] => [
  { valor: null, texto: 'Elija el mes' },
  ...MESES.map((texto, indice) => ({ valor: String(indice + 1), texto })),
];

/** De una fiesta que ya pasó no se puede decir que no se pagará: pudo pagarse en una planilla aprobada. */
const efectoDelReemplazo = (pasada: boolean): string =>
  pasada
    ? '. Esa fecha ya pasó: lo que una planilla aprobada ya pagó por ella no cambia; lo que falte por aprobar ya no la paga como asueto.'
    : ': ese año no se pagará como asueto.';

/**
 * Lo que se avisa antes de guardar una fiesta de fecha única: ese año reemplaza a la anual de la localidad, que deja de
 * pagarse. `null` si no quita ninguna.
 */
export function avisoDeReemplazo(
  edicion: EdicionDeFiestaLocal,
  fiestas: readonly FiestaLocal[],
  hoy = hoyEnIso(),
): string | null {
  const { repeticion, fecha, localidadId, activo, id } = edicion;
  if (repeticion !== 'unica' || !fecha || !localidadId || !activo) return null;
  const anio = fecha.slice(0, 4);
  const dos = (numero: number | null) => String(numero).padStart(2, '0');
  const reemplazadas = fiestas
    .filter((f) => f.id !== id && f.activo && f.repeticion === 'anual' && f.localidadId === localidadId)
    .filter((f) => `${anio}-${dos(f.mes)}-${dos(f.dia)}` !== fecha);
  if (reemplazadas.length === 0) return null;
  const cuales = reemplazadas.map((f) => `«${f.nombre}» (${f.dia} de ${MESES[f.mes! - 1]})`).join(' y ');
  const pasada = reemplazadas.some((f) => `${anio}-${dos(f.mes)}-${dos(f.dia)}` < hoy);
  return `Esta fecha reemplaza en ${anio} a la fiesta anual ${cuales}${efectoDelReemplazo(pasada)}`;
}
