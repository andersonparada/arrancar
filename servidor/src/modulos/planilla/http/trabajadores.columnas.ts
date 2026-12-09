import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

const SEXOS = { F: 'Femenino', M: 'Masculino' };
const CONTRATOS = {
  indefinido: 'Indefinido',
  plazo_fijo: 'Plazo fijo',
  obra_determinada: 'Obra determinada (temporada)',
};
const UNIDADES = { mes: 'Mes', quincena: 'Quincena', semana: 'Semana', dia: 'Día', hora: 'Hora' };

type Opciones = () => Promise<OpcionDeReferencia[]>;

/** De dónde salen las opciones de las columnas que se eligen por nombre. */
export interface OpcionesDelExcelDeTrabajadores {
  puestos: () => Promise<OpcionDeReferencia[]>;
  grupos: () => Promise<OpcionDeReferencia[]>;
  localidades: () => Promise<OpcionDeReferencia[]>;
}

const columnasDeLaPersona = (): Columna[] => [
  { clave: 'nombres', titulo: 'Nombres', requerido: true, tipo: 'texto' },
  { clave: 'apellidos', titulo: 'Apellidos', requerido: false, tipo: 'texto' },
  { clave: 'dpi', titulo: 'DPI', requerido: false, tipo: 'texto' },
  { clave: 'nit', titulo: 'NIT', requerido: false, tipo: 'texto' },
  { clave: 'sexo', titulo: 'Sexo', requerido: true, tipo: 'lista', opciones: SEXOS },
  { clave: 'fechaDeNacimiento', titulo: 'Fecha de nacimiento', requerido: true, tipo: 'fecha' },
  { clave: 'esMadre', titulo: 'Madre (sí/no)', requerido: false, tipo: 'siNo' },
  { clave: 'vecindadDepartamentoCodigo', titulo: 'Departamento de vecindad (código)', requerido: true, tipo: 'texto' },
  { clave: 'vecindadMunicipioCodigo', titulo: 'Municipio de vecindad (código)', requerido: true, tipo: 'texto' },
];

const referencia = (
  clave: string,
  titulo: string,
  { campoDeNombre, opciones, porCodigo = false }: { campoDeNombre: string; opciones: Opciones; porCodigo?: boolean },
): Columna => ({
  clave,
  titulo,
  requerido: true,
  tipo: 'referencia',
  campoDeNombre,
  opciones,
  ...(porCodigo ? { tambienPorCodigo: true } : {}),
});

const columnasDelContrato: Columna[] = [
  {
    clave: 'tipoDeContrato',
    titulo: 'Tipo de contrato (si no, el que corresponde a la naturaleza del puesto)',
    requerido: false,
    tipo: 'lista',
    opciones: CONTRATOS,
  },
  {
    clave: 'descripcionDelHecho',
    titulo: 'Hecho que da fin al contrato (plazo fijo)',
    requerido: false,
    tipo: 'texto',
  },
  {
    clave: 'fechaDeCelebracion',
    titulo: 'Fecha de celebración (si hay contrato escrito)',
    requerido: false,
    tipo: 'fecha',
  },
];

/** La antigüedad de una relación anterior al sistema (carga inicial): distinta del inicio, pide su motivo. */
const columnasDeLaAntiguedad: Columna[] = [
  { clave: 'antiguedadDesde', titulo: 'Antigüedad desde (si no, la fecha de inicio)', requerido: false, tipo: 'fecha' },
  {
    clave: 'motivoDeLaAntiguedad',
    titulo: 'Motivo de la antigüedad (obligatorio si difiere del inicio)',
    requerido: false,
    tipo: 'texto',
  },
];

const columnasDelPuesto = (opciones: OpcionesDelExcelDeTrabajadores): Columna[] => [
  referencia('puestoId', 'Puesto', { campoDeNombre: 'puestoNombre', opciones: opciones.puestos }),
  referencia('grupoDePagoId', 'Grupo de pago', {
    campoDeNombre: 'grupoNombre',
    opciones: opciones.grupos,
    porCodigo: true,
  }),
  referencia('localidadId', 'Localidad', {
    campoDeNombre: 'localidadNombre',
    opciones: opciones.localidades,
    porCodigo: true,
  }),
  { clave: 'fechaDeInicio', titulo: 'Fecha de inicio', requerido: true, tipo: 'fecha' },
  { clave: 'fechaDeFinEstimada', titulo: 'Fecha de fin estimada', requerido: false, tipo: 'fecha' },
  ...columnasDelContrato,
  ...columnasDeLaAntiguedad,
];

/**
 * Las columnas del Excel de trabajadores: lo mínimo del alta (D22-17) con el puesto por su nombre. Los montos salen
 * del puesto; la cuenta bancaria, la afiliación y la declaración de mayoría de edad se hacen en pantalla (P-24).
 */
export const columnasDeTrabajadores = (opciones: OpcionesDelExcelDeTrabajadores): Columna[] => [
  ...columnasDeLaPersona(),
  ...columnasDelPuesto(opciones),
];

/** Lo que solo se escribe al exportar: la cuenta siempre enmascarada y el salario de la condición vigente. */
export const columnasDeTrabajadoresSoloAlExportar: Columna[] = [
  { clave: 'codigo', titulo: 'Código', requerido: false, tipo: 'texto' },
  { clave: 'afiliadoIgss', titulo: 'Afiliado al IGSS', requerido: false, tipo: 'siNo' },
  { clave: 'numeroDeAfiliacion', titulo: 'Número de afiliación', requerido: false, tipo: 'texto' },
  { clave: 'banco', titulo: 'Banco', requerido: false, tipo: 'texto' },
  { clave: 'cuentaEnmascarada', titulo: 'Cuenta (enmascarada)', requerido: false, tipo: 'texto' },
  { clave: 'salarioBase', titulo: 'Salario base', requerido: false, tipo: 'decimal' },
  { clave: 'unidadDelSalario', titulo: 'Unidad del salario', requerido: false, tipo: 'lista', opciones: UNIDADES },
  { clave: 'activo', titulo: 'Activo', requerido: false, tipo: 'siNo' },
];
