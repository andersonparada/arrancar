import { numeroONulo, textoDeEdicion, textoONulo, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type {
  AsuetoDeEmpresa,
  DatosDeAsuetoDeEmpresa,
  LocalidadParaAsueto,
  RepeticionDeAsueto,
} from '../../servicios/asuetos-de-empresa.api';

export const OPCIONES_DE_REPETICION: Record<RepeticionDeAsueto, string> = {
  anual: 'Todos los años (mismo mes y día)',
  unica: 'Una fecha concreta (solo ese año)',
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

/** Lo que muestra cada campo de la ventana mientras se edita un asueto de la empresa. */
export interface EdicionDeAsuetoDeEmpresa {
  abierta: boolean;
  id: string | null;
  /** `null`: rige en todas las localidades. */
  localidadId: string | null;
  /** Para conservar la localidad en el selector aunque la persona no pueda ver la lista de localidades. */
  localidadNombre: string;
  nombre: string;
  repeticion: RepeticionDeAsueto;
  /** El número del mes como texto, porque así lo da el selector. */
  mes: string | null;
  dia: string;
  fecha: string;
  medioDia: boolean;
  activo: boolean;
}

const ASUETO_NUEVO: Omit<EdicionDeAsuetoDeEmpresa, 'abierta' | 'id'> = {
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

/** La ventana abierta con los datos del asueto, o vacía si es nuevo. */
export function edicionDe(asueto?: AsuetoDeEmpresa): EdicionDeAsuetoDeEmpresa {
  if (!asueto) return { abierta: true, id: null, ...ASUETO_NUEVO };
  return {
    abierta: true,
    id: asueto.id,
    localidadId: asueto.localidadId,
    localidadNombre: asueto.localidadNombre ?? '',
    nombre: asueto.nombre,
    repeticion: asueto.repeticion,
    mes: asueto.mes === null ? null : String(asueto.mes),
    dia: textoDeEdicion(asueto.dia),
    fecha: textoDeEdicion(asueto.fecha),
    medioDia: asueto.medioDia,
    activo: asueto.activo,
  };
}

/** Lo que se manda: un asueto anual lleva mes y día; el de una sola fecha, la fecha. */
export function datosDeAsuetoDeEmpresa(edicion: EdicionDeAsuetoDeEmpresa): DatosDeAsuetoDeEmpresa {
  const anual = edicion.repeticion === 'anual';
  return {
    localidadId: edicion.localidadId,
    nombre: edicion.nombre.trim(),
    repeticion: edicion.repeticion,
    mes: anual ? numeroONulo(edicion.mes) : null,
    dia: anual ? numeroONulo(edicion.dia) : null,
    fecha: anual ? null : textoONulo(edicion.fecha),
    medioDia: edicion.medioDia,
    activo: edicion.activo,
  };
}

/**
 * «Todas las localidades» primero y luego las localidades por nombre; la que ya tiene el asueto se conserva aunque
 * esté inactiva o no se pueda ver la lista.
 */
export function opcionesDeLocalidades(
  localidades: LocalidadParaAsueto[],
  actual: EdicionDeAsuetoDeEmpresa,
): OpcionDeRegistro[] {
  const opciones = localidades
    .filter((localidad) => localidad.activo || localidad.id === actual.localidadId)
    .map((localidad) => ({ valor: localidad.id as string | null, texto: localidad.nombre }));
  const yaEsta = opciones.some((opcion) => opcion.valor === actual.localidadId);
  if (actual.localidadId !== null && !yaEsta)
    opciones.push({ valor: actual.localidadId, texto: actual.localidadNombre });
  const ordenadas = opciones.sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
  return [{ valor: null, texto: 'Todas las localidades' }, ...ordenadas];
}

/** Las opciones de mes, en el orden del calendario. */
export const opcionesDeMes = (): OpcionDeRegistro[] => [
  { valor: null, texto: 'Elija el mes' },
  ...MESES.map((texto, indice) => ({ valor: String(indice + 1), texto })),
];
