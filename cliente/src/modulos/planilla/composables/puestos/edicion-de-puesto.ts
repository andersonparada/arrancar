import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import { sinSalarioBase, unidadSegunElTipo } from './opciones-de-puesto';
import type { Concepto } from '../../servicios/conceptos.api';
import type { ActividadDeSalarioMinimo } from '../../servicios/datos-patronales.api';
import type {
  ClaseDeTrabajo,
  DatosDePuesto,
  DestinoDelCosto,
  Jornada,
  NaturalezaDeLaLabor,
  Periodicidad,
  PropuestaDePuesto,
  Puesto,
  TipoDePago,
  UnidadDelSalario,
} from '../../servicios/puestos.api';

/** Un concepto por omisión mientras se edita: valor y cantidad como texto. */
export interface ConceptoEnEdicion {
  conceptoId: string;
  codigo: string;
  nombre: string;
  valor: string;
  cantidad: string;
  /** Solo en las condiciones: la fecha en que la persona aceptó la especie (AAAA-MM-DD). */
  consentimientoEn?: string | null;
}

/** Lo que muestra cada campo del formulario mientras se edita un puesto. */
export interface EdicionDePuesto {
  nombre: string;
  descripcion: string;
  departamentoId: string | null;
  actividad: ActividadDeSalarioMinimo | null;
  tipoDePago: TipoDePago;
  periodicidad: Periodicidad;
  salarioBase: string;
  unidadDelSalario: UnidadDelSalario | null;
  jornada: Jornada;
  horasSemanales: string;
  destinoDelCosto: DestinoDelCosto;
  claseDeTrabajo: ClaseDeTrabajo | null;
  naturalezaDeLaLabor: NaturalezaDeLaLabor | null;
  conceptos: ConceptoEnEdicion[];
}

/** Un puesto nuevo: sueldo mensual de jornada diurna; la clase y la naturaleza de la labor las elige quien lo escribe. */
export function edicionNueva(actividad: ActividadDeSalarioMinimo | null): EdicionDePuesto {
  return {
    nombre: '',
    descripcion: '',
    departamentoId: null,
    actividad,
    tipoDePago: 'sueldo',
    periodicidad: 'mensual',
    salarioBase: '',
    unidadDelSalario: 'mes',
    jornada: 'diurna',
    horasSemanales: '',
    destinoDelCosto: 'administracion',
    claseDeTrabajo: null,
    naturalezaDeLaLabor: null,
    conceptos: [],
  };
}

/** El formulario con los datos de un puesto ya guardado. */
export function edicionDe(puesto: Puesto): EdicionDePuesto {
  return {
    nombre: puesto.nombre,
    descripcion: textoDeEdicion(puesto.descripcion),
    departamentoId: puesto.departamentoId,
    actividad: puesto.actividad,
    tipoDePago: puesto.tipoDePago,
    periodicidad: puesto.periodicidad,
    salarioBase: textoDeEdicion(puesto.salarioBase),
    unidadDelSalario: puesto.unidadDelSalario,
    jornada: puesto.jornada,
    horasSemanales: textoDeEdicion(puesto.horasSemanales),
    destinoDelCosto: puesto.destinoDelCosto,
    claseDeTrabajo: puesto.claseDeTrabajo,
    naturalezaDeLaLabor: puesto.naturalezaDeLaLabor,
    conceptos: puesto.conceptos.map((concepto) => ({
      conceptoId: concepto.conceptoId,
      codigo: concepto.codigo,
      nombre: concepto.nombre,
      valor: textoDeEdicion(concepto.valor),
      cantidad: textoDeEdicion(concepto.cantidad),
    })),
  };
}

/** El número escrito con punto decimal (el teclado del celular puede dar coma); vacío es `null`. */
const decimalONulo = (texto: string): string | null => textoONulo(sinMiles(texto));

/**
 * Lo que se manda al servidor. El destajo no lleva salario ni unidad; sin salario no hay unidad; las horas solo van con
 * la jornada parcial. Quien no ve montos no los escribe: el servidor conserva los que ya tiene el puesto.
 */
export function datosDePuesto(edicion: EdicionDePuesto, verMontos: boolean): DatosDePuesto {
  const conSalario = verMontos && !sinSalarioBase(edicion.tipoDePago) && decimalONulo(edicion.salarioBase) !== null;
  return {
    nombre: edicion.nombre.trim(),
    descripcion: textoONulo(edicion.descripcion),
    departamentoId: edicion.departamentoId,
    actividad: edicion.actividad as ActividadDeSalarioMinimo,
    tipoDePago: edicion.tipoDePago,
    periodicidad: edicion.periodicidad,
    salarioBase: conSalario ? decimalONulo(edicion.salarioBase) : null,
    unidadDelSalario: conSalario ? edicion.unidadDelSalario : null,
    jornada: edicion.jornada,
    horasSemanales: edicion.jornada === 'parcial' ? decimalONulo(edicion.horasSemanales) : null,
    destinoDelCosto: edicion.destinoDelCosto,
    claseDeTrabajo: edicion.claseDeTrabajo as ClaseDeTrabajo,
    naturalezaDeLaLabor: edicion.naturalezaDeLaLabor as NaturalezaDeLaLabor,
    conceptos: edicion.conceptos.map((concepto) => ({
      conceptoId: concepto.conceptoId,
      valor: verMontos ? decimalONulo(concepto.valor) : null,
      cantidad: verMontos ? decimalONulo(concepto.cantidad) : null,
    })),
  };
}

/**
 * Al elegir cómo se paga, se toma lo que propone el servidor: la clase de trabajo (si propone una) y los conceptos de
 * oficio de ese tipo. Los valores ya escritos de un concepto que sigue se conservan.
 */
export function aplicarPropuesta(edicion: EdicionDePuesto, propuesta: PropuestaDePuesto): EdicionDePuesto {
  const antes = new Map(edicion.conceptos.map((concepto) => [concepto.conceptoId, concepto]));
  return {
    ...edicion,
    claseDeTrabajo: propuesta.claseDeTrabajo ?? edicion.claseDeTrabajo,
    unidadDelSalario: unidadSegunElTipo(edicion.unidadDelSalario, edicion.tipoDePago),
    conceptos: propuesta.conceptos.map(({ conceptoId, codigo, nombre }) => ({
      conceptoId,
      codigo,
      nombre,
      valor: antes.get(conceptoId)?.valor ?? '',
      cantidad: antes.get(conceptoId)?.cantidad ?? '',
    })),
  };
}

/**
 * Los conceptos del catálogo que se pueden sumar al puesto, por nombre: ingresos activos que no calcula el motor ni
 * son especie, y que todavía no están. Es una ayuda para no ofrecer lo que el servidor rechazaría; él decide.
 */
export function conceptosParaSumar(catalogo: Concepto[], enEdicion: ConceptoEnEdicion[]): Concepto[] {
  const elegidos = new Set(enEdicion.map((concepto) => concepto.conceptoId));
  return catalogo
    .filter((concepto) => concepto.tipo === 'ingreso' && concepto.activo && concepto.formaDeCalculo !== 'sistema')
    .filter((concepto) => !['especie_alimentos_campo', 'ventaja_economica'].includes(concepto.naturaleza))
    .filter((concepto) => !elegidos.has(concepto.id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** El concepto del catálogo como línea del puesto, sin valor (el del concepto se usa si se deja vacío). */
export const conceptoEnEdicionDe = (concepto: Concepto): ConceptoEnEdicion => ({
  conceptoId: concepto.id,
  codigo: concepto.codigo,
  nombre: concepto.nombre,
  valor: '',
  cantidad: '',
});
