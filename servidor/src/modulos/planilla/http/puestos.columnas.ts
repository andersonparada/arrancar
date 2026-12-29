import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

const ACTIVIDADES = { agricola: 'Agrícola', no_agricola: 'No agrícola', exportadora_maquila: 'Exportadora o maquila' };
const TIPOS_DE_PAGO = {
  sueldo: 'Sueldo',
  jornal: 'Jornal',
  destajo: 'Destajo',
  mixto: 'Jornal y destajo',
  comision: 'Solo comisión',
};
const PERIODICIDADES = { mensual: 'Mensual', quincenal: 'Quincenal', catorcenal: 'Catorcenal', semanal: 'Semanal' };
const UNIDADES = { mes: 'Mes', quincena: 'Quincena', semana: 'Semana', dia: 'Día', hora: 'Hora' };
const JORNADAS = { diurna: 'Diurna', mixta: 'Mixta', nocturna: 'Nocturna', parcial: 'Parcial' };
const DESTINOS = { administracion: 'Administración', ventas: 'Ventas', produccion: 'Producción' };
const CLASES = { manual: 'Manual', intelectual: 'Intelectual', domestico: 'Doméstico' };
const NATURALEZAS = { permanente: 'Permanente', temporal: 'Temporal' };

/** La ayuda de la columna «Naturaleza de la labor»: ejemplos de cualquier rubro (dictamen laboral §5). */
export const NOTAS_DE_PUESTOS = [
  'Naturaleza de la labor: Temporal es la de una cosecha o una obra que termina (cosecha de tabaco, corte de milpa); ' +
    'Permanente es la que se necesita todo el año (ordeño, cuido de ganado, papaya que se cosecha todo el año, secretaria).',
];

const columnasDeIdentificacion = (departamentos: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'descripcion', titulo: 'Descripción', requerido: false, tipo: 'texto' },
  {
    clave: 'departamentoId',
    titulo: 'Departamento',
    requerido: false,
    tipo: 'referencia',
    campoDeNombre: 'departamentoNombre',
    opciones: departamentos,
  },
];

const columnasDelPago = (): Columna[] => [
  {
    clave: 'actividad',
    titulo: 'Actividad para el salario mínimo',
    requerido: true,
    tipo: 'lista',
    opciones: ACTIVIDADES,
  },
  { clave: 'tipoDePago', titulo: 'Tipo de pago', requerido: true, tipo: 'lista', opciones: TIPOS_DE_PAGO },
  { clave: 'periodicidad', titulo: 'Cada cuánto se paga', requerido: true, tipo: 'lista', opciones: PERIODICIDADES },
  { clave: 'salarioBase', titulo: 'Salario base', requerido: false, tipo: 'decimal' },
  { clave: 'unidadDelSalario', titulo: 'Unidad del salario', requerido: false, tipo: 'lista', opciones: UNIDADES },
  { clave: 'jornada', titulo: 'Jornada', requerido: true, tipo: 'lista', opciones: JORNADAS },
  { clave: 'horasSemanales', titulo: 'Horas semanales', requerido: false, tipo: 'decimal' },
  { clave: 'destinoDelCosto', titulo: 'Destino del costo', requerido: true, tipo: 'lista', opciones: DESTINOS },
  { clave: 'claseDeTrabajo', titulo: 'Clase de trabajo', requerido: true, tipo: 'lista', opciones: CLASES },
  {
    clave: 'naturalezaDeLaLabor',
    titulo: 'Naturaleza de la labor',
    requerido: true,
    tipo: 'lista',
    opciones: NATURALEZAS,
  },
];

/**
 * Las columnas del Excel de los puestos: los mismos datos del formulario. Los conceptos no se importan (se proponen
 * los de oficio del tipo de pago); al exportar salen en una columna de texto, solo para informar.
 */
export const columnasDePuestos = (departamentos: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  ...columnasDeIdentificacion(departamentos),
  ...columnasDelPago(),
];

/** Lo que solo se escribe al exportar: si está activo y los conceptos por omisión, como texto. */
export const columnasDePuestosSoloAlExportar: Columna[] = [
  { clave: 'activo', titulo: 'Activo', requerido: false, tipo: 'siNo' },
  { clave: 'conceptosEnTexto', titulo: 'Conceptos por omisión', requerido: false, tipo: 'texto' },
];
