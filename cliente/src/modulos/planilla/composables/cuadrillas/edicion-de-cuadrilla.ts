import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { ClaseDeCuadrilla, Cuadrilla, DatosDeCuadrilla, DocumentoDeCobro } from '../../servicios/cuadrillas.api';

/** El formulario de una cuadrilla mientras se escribe: los textos como texto y las respuestas sin marcar en `null`. */
export interface EdicionDeCuadrilla {
  nombre: string;
  clase: ClaseDeCuadrilla | null;
  localidadId: string | null;
  grupoDePagoId: string | null;
  puestoId: string | null;
  encargadoTrabajadorId: string | null;
  conceptoDeUnidadesId: string | null;
  unidad: string;
  descripcionDelHecho: string;
  contratistaTerceroId: string | null;
  numeroPatronalDelContratista: string;
  contratoEscrito: boolean | null;
  mediosPropios: boolean | null;
  empresaDirigeElTrabajo: boolean | null;
  documentoDeCobro: DocumentoDeCobro | null;
  tarifaDiaria: string;
  tarifaPorUnidad: string;
  tarifaDesde: string;
  vigenteDesde: string;
  vigenteHasta: string;
  observaciones: string;
}

export const cuadrillaNueva = (hoy: string): EdicionDeCuadrilla => ({
  nombre: '',
  clase: null,
  localidadId: null,
  grupoDePagoId: null,
  puestoId: null,
  encargadoTrabajadorId: null,
  conceptoDeUnidadesId: null,
  unidad: '',
  descripcionDelHecho: '',
  contratistaTerceroId: null,
  numeroPatronalDelContratista: '',
  contratoEscrito: null,
  mediosPropios: null,
  empresaDirigeElTrabajo: null,
  documentoDeCobro: null,
  tarifaDiaria: '',
  tarifaPorUnidad: '',
  tarifaDesde: '',
  vigenteDesde: hoy,
  vigenteHasta: '',
  observaciones: '',
});

export const edicionDeCuadrilla = (cuadrilla: Cuadrilla): EdicionDeCuadrilla => ({
  nombre: cuadrilla.nombre,
  clase: cuadrilla.clase,
  localidadId: cuadrilla.localidadId,
  grupoDePagoId: cuadrilla.grupoDePagoId,
  puestoId: cuadrilla.puestoId,
  encargadoTrabajadorId: cuadrilla.encargadoTrabajadorId,
  conceptoDeUnidadesId: cuadrilla.conceptoDeUnidadesId,
  unidad: textoDeEdicion(cuadrilla.unidad),
  descripcionDelHecho: textoDeEdicion(cuadrilla.descripcionDelHecho),
  contratistaTerceroId: cuadrilla.contratistaTerceroId,
  numeroPatronalDelContratista: textoDeEdicion(cuadrilla.numeroPatronalDelContratista),
  contratoEscrito: cuadrilla.contratoEscrito,
  mediosPropios: cuadrilla.mediosPropios,
  empresaDirigeElTrabajo: cuadrilla.empresaDirigeElTrabajo,
  documentoDeCobro: cuadrilla.documentoDeCobro,
  tarifaDiaria: textoDeEdicion(cuadrilla.tarifaDiaria),
  tarifaPorUnidad: textoDeEdicion(cuadrilla.tarifaPorUnidad),
  tarifaDesde: '',
  vigenteDesde: cuadrilla.vigenteDesde,
  vigenteHasta: textoDeEdicion(cuadrilla.vigenteHasta),
  observaciones: textoDeEdicion(cuadrilla.observaciones),
});

type SoloDePropia = Pick<
  DatosDeCuadrilla,
  'grupoDePagoId' | 'puestoId' | 'encargadoTrabajadorId' | 'conceptoDeUnidadesId' | 'descripcionDelHecho'
>;

function datosDePropia(edicion: EdicionDeCuadrilla, propia: boolean): SoloDePropia {
  return {
    grupoDePagoId: propia ? edicion.grupoDePagoId : null,
    puestoId: propia ? edicion.puestoId : null,
    encargadoTrabajadorId: propia ? edicion.encargadoTrabajadorId : null,
    conceptoDeUnidadesId: propia ? edicion.conceptoDeUnidadesId : null,
    descripcionDelHecho: propia ? textoONulo(edicion.descripcionDelHecho) : null,
  };
}

/** Lo que solo lleva el contratista; las tarifas, solo de quien puede escribir montos. */
function datosDeContratista(edicion: EdicionDeCuadrilla, contratista: boolean, verMontos: boolean) {
  const si = <T>(valor: T): T | null => (contratista ? valor : null);
  return {
    contratistaTerceroId: si(edicion.contratistaTerceroId),
    numeroPatronalDelContratista: si(textoONulo(edicion.numeroPatronalDelContratista)),
    contratoEscrito: si(edicion.contratoEscrito),
    mediosPropios: si(edicion.mediosPropios),
    empresaDirigeElTrabajo: si(edicion.empresaDirigeElTrabajo),
    documentoDeCobro: si(edicion.documentoDeCobro),
    tarifaDiaria: verMontos ? si(textoONulo(edicion.tarifaDiaria)) : null,
    tarifaPorUnidad: verMontos ? si(textoONulo(edicion.tarifaPorUnidad)) : null,
  };
}

/** Lo que se manda: cada clase solo con sus campos. */
export function datosDeCuadrilla(edicion: EdicionDeCuadrilla, verMontos: boolean): DatosDeCuadrilla {
  return {
    nombre: edicion.nombre.trim(),
    clase: edicion.clase as ClaseDeCuadrilla,
    localidadId: edicion.localidadId ?? '',
    unidad: textoONulo(edicion.unidad),
    ...datosDePropia(edicion, edicion.clase === 'propia'),
    ...datosDeContratista(edicion, edicion.clase === 'contratista', verMontos),
    vigenteDesde: edicion.vigenteDesde,
    vigenteHasta: textoONulo(edicion.vigenteHasta),
    observaciones: textoONulo(edicion.observaciones),
    tarifaDesde: textoONulo(edicion.tarifaDesde),
  };
}

/**
 * Por qué el contratista podría ser solo un intermediario (CT art. 5), para avisarlo mientras se llena. El servidor lo
 * vuelve a calcular; aquí no impide guardar.
 */
export function motivosMientrasSeLlena(edicion: EdicionDeCuadrilla): string[] {
  if (edicion.clase !== 'contratista') return [];
  const motivos: [boolean, string][] = [
    [edicion.numeroPatronalDelContratista.trim() === '', 'sin número patronal'],
    [edicion.mediosPropios === false, 'no trabaja con sus propios medios'],
    [edicion.documentoDeCobro === 'factura_especial', 'cobra con factura especial'],
    [edicion.empresaDirigeElTrabajo === true, 'la empresa dirige el trabajo'],
  ];
  return motivos.filter(([aplica]) => aplica).map(([, texto]) => texto);
}

/** Qué pasa con la planilla del grupo si quedan jornadas sin repartir, según lo configurado. */
export const ayudaDelGrupoDePago = (alAprobar: 'bloquear' | 'avisar'): string =>
  alAprobar === 'bloquear'
    ? 'Su planilla no se aprueba si quedan jornadas sin repartir.'
    : 'Su planilla se puede aprobar con jornadas sin repartir, escribiendo el motivo: esas personas cobran después en una complementaria.';

const numero = (texto: string | null): number | null => (texto === null || texto === '' ? null : Number(texto));

/** Se pide «desde cuándo» solo si cambió una tarifa y la cuadrilla ya tiene jornadas. */
export function pideTarifaDesde(edicion: EdicionDeCuadrilla, guardada: Cuadrilla | null): boolean {
  if (!guardada || guardada.clase !== 'contratista' || guardada.ultimaJornada === null) return false;
  return (
    numero(edicion.tarifaDiaria.trim()) !== numero(guardada.tarifaDiaria) ||
    numero(edicion.tarifaPorUnidad.trim()) !== numero(guardada.tarifaPorUnidad)
  );
}
