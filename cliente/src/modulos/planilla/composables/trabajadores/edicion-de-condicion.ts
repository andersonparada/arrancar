import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { ConceptoEnEdicion } from '../puestos/edicion-de-puesto';
import { unidadSegunElTipo } from '../puestos/opciones-de-puesto';
import { grupoSugerido } from './referencias-de-trabajadores';
import type { ActividadDeSalarioMinimo } from '../../servicios/datos-patronales.api';
import type {
  ClaseDeTrabajo,
  DestinoDelCosto,
  Jornada,
  Puesto,
  TipoDePago,
  UnidadDelSalario,
} from '../../servicios/puestos.api';
import type { AjustesDeCondicion, Condicion, DatosDeCondicion } from '../../servicios/trabajadores.api';

/** Lo que muestra cada campo de la condición mientras se edita: lo copiado del puesto y lo que se ajusta. */
export interface EdicionDeCondicion {
  puestoId: string | null;
  grupoDePagoId: string | null;
  localidadId: string | null;
  /** Solo se usa al agregar una condición nueva a una persona que ya existe. */
  vigenteDesde: string;
  actividad: ActividadDeSalarioMinimo | null;
  jornada: Jornada;
  horasSemanales: string;
  tipoDePago: TipoDePago;
  claseDeTrabajo: ClaseDeTrabajo | null;
  salarioBase: string;
  unidadDelSalario: UnidadDelSalario | null;
  destinoDelCosto: DestinoDelCosto;
  conceptos: ConceptoEnEdicion[];
}

/** Una condición sin puesto elegido: nada se llena hasta elegirlo. */
export function condicionVacia(vigenteDesde = ''): EdicionDeCondicion {
  return {
    puestoId: null,
    grupoDePagoId: null,
    localidadId: null,
    vigenteDesde,
    actividad: null,
    jornada: 'diurna',
    horasSemanales: '',
    tipoDePago: 'sueldo',
    claseDeTrabajo: null,
    salarioBase: '',
    unidadDelSalario: null,
    destinoDelCosto: 'administracion',
    conceptos: [],
  };
}

/** Al elegir el puesto, la condición toma lo que el puesto pacta; el grupo, la localidad y la fecha no cambian. */
export function copiarDelPuesto(edicion: EdicionDeCondicion, puesto: Puesto): EdicionDeCondicion {
  return {
    ...edicion,
    puestoId: puesto.id,
    actividad: puesto.actividad,
    jornada: puesto.jornada,
    horasSemanales: textoDeEdicion(puesto.horasSemanales),
    tipoDePago: puesto.tipoDePago,
    claseDeTrabajo: puesto.claseDeTrabajo,
    salarioBase: textoDeEdicion(puesto.salarioBase),
    unidadDelSalario: puesto.unidadDelSalario,
    destinoDelCosto: puesto.destinoDelCosto,
    conceptos: puesto.conceptos.map(({ conceptoId, codigo, nombre, valor, cantidad }) => ({
      conceptoId,
      codigo,
      nombre,
      valor: textoDeEdicion(valor),
      cantidad: textoDeEdicion(cantidad),
    })),
  };
}

/**
 * Lo que queda al elegir (o quitar) el puesto: sin puesto, la condición se vacía pero conserva dónde y desde cuándo; con
 * él, copia lo del puesto y propone el grupo de pago si todavía no hay uno y solo uno se paga con su periodicidad.
 */
export function condicionAlElegirPuesto(
  edicion: EdicionDeCondicion,
  puesto: Puesto | undefined,
  grupos: Parameters<typeof grupoSugerido>[0],
): EdicionDeCondicion {
  if (!puesto) {
    const { grupoDePagoId, localidadId } = edicion;
    return { ...condicionVacia(edicion.vigenteDesde), grupoDePagoId, localidadId };
  }
  const copiada = copiarDelPuesto(edicion, puesto);
  if (copiada.grupoDePagoId !== null) return copiada;
  const contexto = { periodicidad: puesto.periodicidad, localidadId: copiada.localidadId };
  return { ...copiada, grupoDePagoId: grupoSugerido(grupos, contexto) };
}

/** La condición ya guardada, lista para corregirla. */
export function edicionDeLaCondicion(condicion: Condicion): EdicionDeCondicion {
  return {
    puestoId: condicion.puestoId,
    grupoDePagoId: condicion.grupoDePagoId,
    localidadId: condicion.localidadId,
    vigenteDesde: condicion.vigenteDesde,
    actividad: condicion.actividad,
    jornada: condicion.jornada,
    horasSemanales: textoDeEdicion(condicion.horasSemanales),
    tipoDePago: condicion.tipoDePago,
    claseDeTrabajo: condicion.claseDeTrabajo,
    salarioBase: textoDeEdicion(condicion.salarioBase),
    unidadDelSalario: condicion.unidadDelSalario,
    destinoDelCosto: condicion.destinoDelCosto,
    conceptos: condicion.conceptos.map(({ conceptoId, codigo, nombre, valor, cantidad, consentimientoEn }) => ({
      conceptoId,
      codigo,
      nombre,
      valor: textoDeEdicion(valor),
      cantidad: textoDeEdicion(cantidad),
      consentimientoEn,
    })),
  };
}

/** El número escrito con punto decimal (el teclado del celular puede dar coma); vacío es `null`. */
const decimalONulo = (texto: string | null | undefined): string | null => textoONulo(texto)?.replace(',', '.') ?? null;

/** ¿Es el mismo número? Vacío y vacío son iguales; «4000» y «4000.00» también. */
export function mismoNumero(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = decimalONulo(a);
  const y = decimalONulo(b);
  if (x === null || y === null) return x === y;
  return Number(x) === Number(y);
}

/** ¿Los conceptos de la condición son los mismos del puesto, con los mismos valores y cantidades? */
function mismosConceptos(propios: ConceptoEnEdicion[], delPuesto: ConceptoEnEdicion[]): boolean {
  if (propios.length !== delPuesto.length) return false;
  const base = new Map(delPuesto.map((concepto) => [concepto.conceptoId, concepto]));
  return propios.every((concepto) => {
    const otro = base.get(concepto.conceptoId);
    return otro && mismoNumero(concepto.valor, otro.valor) && mismoNumero(concepto.cantidad, otro.cantidad);
  });
}

/** Lo que el puesto pacta, con el formato de la edición, para compararlo con lo escrito. */
const comoCondicion = (puesto: Puesto): EdicionDeCondicion => copiarDelPuesto(condicionVacia(), puesto);

type Comparador = [nombre: string, difiere: (e: EdicionDeCondicion, p: EdicionDeCondicion) => boolean];

const COMPARADORES_DE_DINERO: Comparador[] = [
  ['Cómo se paga', (e, p) => e.tipoDePago !== p.tipoDePago],
  ['Salario', (e, p) => !mismoNumero(e.salarioBase, p.salarioBase) || e.unidadDelSalario !== p.unidadDelSalario],
  ['Conceptos', (e, p) => !mismosConceptos(e.conceptos, p.conceptos)],
];

const COMPARADORES_DE_FORMA: Comparador[] = [
  [
    'Jornada',
    (e, p) => e.jornada !== p.jornada || (e.jornada === 'parcial' && !mismoNumero(e.horasSemanales, p.horasSemanales)),
  ],
  ['Actividad', (e, p) => e.actividad !== p.actividad],
  ['Clase de trabajo', (e, p) => e.claseDeTrabajo !== p.claseDeTrabajo],
  ['Destino del costo', (e, p) => e.destinoDelCosto !== p.destinoDelCosto],
];

/**
 * En qué se aparta la condición de lo que pacta el puesto, para marcarla «Ajustada» y avisar qué se cambió. Sin
 * `montos.ver` no se compara el dinero (el puesto lo trae vacío y la persona no puede cambiarlo).
 */
export function diferenciasConElPuesto(
  edicion: EdicionDeCondicion,
  puesto: Puesto | null,
  verMontos: boolean,
): string[] {
  if (puesto === null) return [];
  const delPuesto = comoCondicion(puesto);
  const comparadores = verMontos ? [...COMPARADORES_DE_DINERO, ...COMPARADORES_DE_FORMA] : COMPARADORES_DE_FORMA;
  return comparadores.filter(([, difiere]) => difiere(edicion, delPuesto)).map(([nombre]) => nombre);
}

/** Con el destajo no hay salario ni unidad; la unidad que no sirve al tipo se cambia por la usual. */
function dineroDe(edicion: EdicionDeCondicion): Pick<AjustesDeCondicion, 'salarioBase' | 'unidadDelSalario'> {
  if (edicion.tipoDePago === 'destajo') return { salarioBase: null, unidadDelSalario: null };
  const salarioBase = decimalONulo(edicion.salarioBase);
  const unidad = unidadSegunElTipo(edicion.unidadDelSalario, edicion.tipoDePago);
  return { salarioBase, unidadDelSalario: salarioBase === null ? null : unidad };
}

/** Lo que cambia en la forma de trabajo (actividad, clase, destino y jornada) respecto del puesto. */
function ajustesDeForma(edicion: EdicionDeCondicion, delPuesto: EdicionDeCondicion): AjustesDeCondicion {
  const ajustes: AjustesDeCondicion = {};
  if (edicion.actividad !== delPuesto.actividad) ajustes.actividad = edicion.actividad ?? undefined;
  if (edicion.claseDeTrabajo !== delPuesto.claseDeTrabajo) ajustes.claseDeTrabajo = edicion.claseDeTrabajo ?? undefined;
  if (edicion.destinoDelCosto !== delPuesto.destinoDelCosto) ajustes.destinoDelCosto = edicion.destinoDelCosto;
  return { ...ajustes, ...ajustesDeJornada(edicion, delPuesto) };
}

/** La jornada y las horas semanales, si cambian respecto del puesto. */
function ajustesDeJornada(edicion: EdicionDeCondicion, delPuesto: EdicionDeCondicion): AjustesDeCondicion {
  if (edicion.jornada === delPuesto.jornada && mismoNumero(edicion.horasSemanales, delPuesto.horasSemanales)) return {};
  const horas = edicion.jornada === 'parcial' ? decimalONulo(edicion.horasSemanales) : null;
  return { jornada: edicion.jornada, horasSemanales: horas };
}

/** Lo que cambia en el pago (tipo, salario y unidad) respecto del puesto. */
function ajustesDeDinero(edicion: EdicionDeCondicion, delPuesto: EdicionDeCondicion): AjustesDeCondicion {
  const dinero = dineroDe(edicion);
  const ajustes = edicion.tipoDePago !== delPuesto.tipoDePago ? { tipoDePago: edicion.tipoDePago } : {};
  const cambia =
    !mismoNumero(dinero.salarioBase, delPuesto.salarioBase) || dinero.unidadDelSalario !== delPuesto.unidadDelSalario;
  return cambia ? { ...ajustes, ...dinero } : ajustes;
}

/** Los campos que cambian respecto del puesto; solo ellos se mandan, el servidor copia el resto. */
export function ajustesDeCondicion(
  edicion: EdicionDeCondicion,
  puesto: Puesto,
  verMontos: boolean,
): AjustesDeCondicion {
  const delPuesto = comoCondicion(puesto);
  const deForma = ajustesDeForma(edicion, delPuesto);
  return verMontos ? { ...deForma, ...ajustesDeDinero(edicion, delPuesto) } : deForma;
}

/** La lista de conceptos que se manda, con su fecha de consentimiento si la tenían. */
const conceptosAEnviar = (conceptos: ConceptoEnEdicion[]): NonNullable<DatosDeCondicion['conceptos']> =>
  conceptos.map((concepto) => ({
    conceptoId: concepto.conceptoId,
    valor: decimalONulo(concepto.valor),
    cantidad: decimalONulo(concepto.cantidad),
    consentimientoEn: concepto.consentimientoEn ?? null,
  }));

/**
 * Lo que se manda al servidor: el puesto, el grupo, la localidad y, solo si la persona se aparta del puesto y el usuario
 * ve montos, los ajustes y la lista de conceptos completa. Sin ajustes el servidor copia el puesto tal cual.
 */
export function datosDeCondicion(edicion: EdicionDeCondicion, puesto: Puesto, verMontos: boolean): DatosDeCondicion {
  const datos: DatosDeCondicion = {
    puestoId: puesto.id,
    grupoDePagoId: edicion.grupoDePagoId as string,
    localidadId: edicion.localidadId as string,
  };
  const ajustes = ajustesDeCondicion(edicion, puesto, verMontos);
  if (Object.keys(ajustes).length) datos.ajustes = ajustes;
  if (verMontos && !mismosConceptos(edicion.conceptos, comoCondicion(puesto).conceptos)) {
    datos.conceptos = conceptosAEnviar(edicion.conceptos);
  }
  return datos;
}
