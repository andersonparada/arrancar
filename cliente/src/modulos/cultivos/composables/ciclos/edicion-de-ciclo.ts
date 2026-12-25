import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  Ciclo,
  ClaseDeCiclo,
  DatosDeCiclo,
  DatosDeEdicionDeCiclo,
  EstadoDeCiclo,
} from '../../servicios/ciclos.api';
import {
  parcelasDeRenglones,
  renglonDeParcela,
  renglonNuevo,
  type RenglonDeParcela,
} from '../siembra/edicion-de-parcelas';
import type { AjustesDeSuperficie } from '../superficie/unidades-de-superficie';

export const OPCIONES_DE_CLASE_DE_CICLO: Record<ClaseDeCiclo, string> = {
  anual: 'Anual (una siembra, una cosecha)',
  campana: 'Campaña de una plantación en producción',
  formacion: 'Formación de una plantación',
  productivo: 'Ciclo productivo (planta de vida corta)',
};

export const OPCIONES_DE_ESTADO_DE_CICLO: Record<EstadoDeCiclo, string> = {
  planificado: 'Planificado',
  en_curso: 'En curso',
  cerrado: 'Cerrado',
  anulado: 'Anulado',
};

/** Qué es cada clase de ciclo, para quien no la conoce (`diseno-cultivos.md` §3.2 y §22.2). */
export const AYUDA_DE_CLASE_DE_CICLO: Record<ClaseDeCiclo | 'sinElegir', string> = {
  anual: 'Tabaco, maíz, frijol: se siembra, se cosecha y el ciclo termina.',
  campana: 'Cada cosecha de una plantación que ya produce (el café, el aguacate): su costo se carga por campaña.',
  formacion: 'Los años de formación de una plantación: su costo se acumula hasta que empiece a producir.',
  productivo: 'Papaya, piña, plátano: un solo ciclo desde la siembra hasta la renovación.',
  sinElegir: 'Elija la clase para ver qué significa. El cultivo decide cuáles admite.',
};

/**
 * Las clases que se ofrecen: las que admite el cultivo elegido (todas mientras no se elija) y «Campaña» solo con una
 * plantación en producción (o si el ciclo ya lo es).
 */
export function clasesQueSeOfrecen(
  hayEnProduccion: boolean,
  actual: ClaseDeCiclo | null,
  admitidas: readonly ClaseDeCiclo[] | null = null,
) {
  const todas = Object.entries(OPCIONES_DE_CLASE_DE_CICLO) as [ClaseDeCiclo, string][];
  return todas
    .filter(([clase]) => !admitidas || admitidas.includes(clase))
    .filter(([clase]) => clase !== 'campana' || hayEnProduccion || actual === 'campana')
    .map(([valor, texto]) => ({ valor, texto }));
}

/** Lo elegido después de cambiar de cultivo: se quita lo que ya no admite y, si solo admite una, queda puesta. */
export function claseParaElCultivo(
  actual: ClaseDeCiclo | null,
  admitidas: readonly ClaseDeCiclo[] | null,
): ClaseDeCiclo | null {
  if (!admitidas) return actual;
  if (admitidas.length === 1) return admitidas[0]!;
  return actual && admitidas.includes(actual) ? actual : null;
}

/** Las clases que pide una plantación: la formación y la campaña cuelgan de una. */
export const llevaPlantacion = (clase: ClaseDeCiclo | null): boolean => clase === 'formacion' || clase === 'campana';

/** Lo que muestra cada campo del formulario mientras se registra o se edita un ciclo. */
export interface EdicionDeCiclo {
  id: string | null;
  codigo: string;
  nombre: string;
  localidadId: string | null;
  clase: ClaseDeCiclo | null;
  cultivoId: string | null;
  variedadId: string | null;
  destinoId: string | null;
  plantacionId: string | null;
  asociadoACicloId: string | null;
  fechaDeSiembraPlaneada: string;
  fechaDeCosechaEsperada: string;
  produccionEsperada: string | number;
  observaciones: string;
  parcelas: RenglonDeParcela[];
}

/** Un ciclo nuevo, con una parcela por llenar y lo que traiga la dirección (p. ej. la localidad). */
export function edicionNuevaDeCiclo(
  ajustes: AjustesDeSuperficie,
  inicio: Partial<EdicionDeCiclo> = {},
): EdicionDeCiclo {
  return {
    id: null,
    codigo: '',
    nombre: '',
    localidadId: null,
    clase: null,
    cultivoId: null,
    variedadId: null,
    destinoId: null,
    plantacionId: null,
    asociadoACicloId: null,
    fechaDeSiembraPlaneada: '',
    fechaDeCosechaEsperada: '',
    produccionEsperada: '',
    observaciones: '',
    parcelas: [renglonNuevo(ajustes)],
    ...inicio,
  };
}

/** El formulario con lo que ya tiene el ciclo guardado. */
export function edicionDeCiclo(ciclo: Ciclo, ajustes: AjustesDeSuperficie): EdicionDeCiclo {
  return {
    id: ciclo.id,
    codigo: ciclo.codigo,
    nombre: ciclo.nombre,
    localidadId: ciclo.localidadId,
    clase: ciclo.clase,
    cultivoId: ciclo.cultivoId,
    variedadId: ciclo.variedadId,
    destinoId: ciclo.destinoId,
    plantacionId: ciclo.plantacionId,
    asociadoACicloId: ciclo.asociadoACicloId,
    fechaDeSiembraPlaneada: ciclo.fechaDeSiembraPlaneada,
    fechaDeCosechaEsperada: textoDeEdicion(ciclo.fechaDeCosechaEsperada),
    produccionEsperada: textoDeEdicion(ciclo.produccionEsperada),
    observaciones: textoDeEdicion(ciclo.observaciones),
    parcelas: ciclo.parcelas.map((parcela) => renglonDeParcela(parcela, ajustes)),
  };
}

/** Lo que se puede cambiar de un ciclo ya registrado. */
export const cambioDeCiclo = (edicion: EdicionDeCiclo): DatosDeEdicionDeCiclo => ({
  nombre: edicion.nombre.trim(),
  variedadId: edicion.variedadId,
  destinoId: edicion.destinoId,
  asociadoACicloId: edicion.asociadoACicloId,
  fechaDeSiembraPlaneada: edicion.fechaDeSiembraPlaneada,
  fechaDeCosechaEsperada: textoONulo(edicion.fechaDeCosechaEsperada),
  produccionEsperada: textoONulo(edicion.produccionEsperada),
  observaciones: textoONulo(edicion.observaciones),
  parcelas: parcelasDeRenglones(edicion.parcelas, edicion.asociadoACicloId !== null),
});

/** Lo que se manda para registrar el ciclo; la plantación solo viaja en la formación y la campaña. */
export const datosDeCiclo = (edicion: EdicionDeCiclo): DatosDeCiclo => ({
  ...cambioDeCiclo(edicion),
  codigo: edicion.codigo.trim().toUpperCase(),
  localidadId: edicion.localidadId ?? '',
  clase: edicion.clase ?? 'anual',
  cultivoId: edicion.cultivoId ?? '',
  plantacionId: llevaPlantacion(edicion.clase) ? edicion.plantacionId : null,
});

/** Un nombre para empezar: «Tabaco 2027», con el año de la siembra planeada; el operador lo cambia si quiere. */
export function nombreSugerido(cultivoNombre: string | null, fechaDeSiembra: string): string {
  const anio = /^(\d{4})-/.exec(fechaDeSiembra)?.[1];
  return [cultivoNombre, anio].filter(Boolean).join(' ');
}
