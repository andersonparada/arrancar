import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

const CLASES = {
  arrendamiento: 'Arrendamiento',
  usufructo: 'Usufructo',
  comodato: 'Comodato',
  aparceria: 'Aparcería o medianía',
  otro: 'Otro',
};

const LADOS = { recibido: 'Recibido (la empresa usa la tierra)', otorgado: 'Otorgado (la empresa la cede)' };

const FORMAS_DE_RENTA = {
  dinero: 'Dinero',
  especie_cantidad: 'Especie: cantidad',
  especie_porcentaje: 'Especie: porcentaje de la cosecha',
};

const PERIODICIDADES = {
  mensual: 'Mensual',
  bimestral: 'Bimestral',
  trimestral: 'Trimestral',
  semestral: 'Semestral',
  anual: 'Anual',
  por_cosecha: 'Por cosecha',
  unica: 'Única',
};

const QUIEN_PAGA_EL_IUSI = { arrendador: 'Arrendador', arrendatario: 'Arrendatario' };

const TIPOS_DE_DOCUMENTO = {
  escritura_publica: 'Escritura pública',
  documento_privado: 'Documento privado',
  documento_privado_legalizado: 'Documento privado legalizado',
  verbal: 'Verbal',
};

const columnasDeLaTenencia = (localidades: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  {
    clave: 'localidadId',
    titulo: 'Localidad',
    requerido: true,
    tipo: 'referencia',
    campoDeNombre: 'localidadNombre',
    opciones: localidades,
    tambienPorCodigo: true,
  },
  { clave: 'clase', titulo: 'Clase', requerido: true, tipo: 'lista', opciones: CLASES },
  { clave: 'lado', titulo: 'Lado', requerido: true, tipo: 'lista', opciones: LADOS },
  { clave: 'contraparte', titulo: 'Contraparte (NIT o nombre)', requerido: true, tipo: 'texto' },
  { clave: 'parcelasCodigos', titulo: 'Parcelas (códigos separados con «;»)', requerido: true, tipo: 'texto' },
  { clave: 'fechaDeInicio', titulo: 'Inicio', requerido: true, tipo: 'fecha' },
  { clave: 'fechaDeFin', titulo: 'Fin (último día)', requerido: false, tipo: 'fecha' },
  { clave: 'prorrogaAutomatica', titulo: 'Prórroga automática', requerido: false, tipo: 'siNo' },
];

/** Las opciones de las referencias de una fila: la localidad y lo de Inventarios. */
export interface OpcionesDeContratos {
  localidadId: () => Promise<OpcionDeReferencia[]>;
  articuloId: () => Promise<OpcionDeReferencia[]>;
  unidadDeEspecieId: () => Promise<OpcionDeReferencia[]>;
}

/** El producto y la unidad como se escriben en el papel, con su artículo y su unidad de Inventarios, si los hay. */
const columnasDeLaEspecie = ({ articuloId, unidadDeEspecieId }: OpcionesDeContratos): Columna[] => [
  { clave: 'unidadDeEspecie', titulo: 'Unidad de la especie', requerido: false, tipo: 'texto' },
  {
    clave: 'unidadDeEspecieId',
    titulo: 'Unidad de Inventarios (nombre o símbolo)',
    requerido: false,
    tipo: 'referencia',
    campoDeNombre: 'unidadDeEspecieNombre',
    opciones: unidadDeEspecieId,
    tambienPorCodigo: true,
  },
  { clave: 'porcentajeDeCosecha', titulo: 'Porcentaje de la cosecha', requerido: false, tipo: 'decimal' },
  { clave: 'producto', titulo: 'Producto', requerido: false, tipo: 'texto' },
  {
    clave: 'articuloId',
    titulo: 'Artículo de Inventarios',
    requerido: false,
    tipo: 'referencia',
    campoDeNombre: 'articuloNombre',
    opciones: articuloId,
    tambienPorCodigo: true,
  },
];

const columnasDeLaRenta = (opciones: OpcionesDeContratos): Columna[] => [
  { clave: 'formaDeRenta', titulo: 'Forma de renta', requerido: false, tipo: 'lista', opciones: FORMAS_DE_RENTA },
  { clave: 'periodicidad', titulo: 'Periodicidad', requerido: false, tipo: 'lista', opciones: PERIODICIDADES },
  { clave: 'montoPorPeriodo', titulo: 'Monto por período', requerido: false, tipo: 'decimal' },
  { clave: 'moneda', titulo: 'Moneda', requerido: false, tipo: 'texto' },
  { clave: 'montoIncluyeIva', titulo: 'El monto incluye IVA', requerido: false, tipo: 'siNo' },
  { clave: 'cantidadPorPeriodo', titulo: 'Cantidad por período', requerido: false, tipo: 'decimal' },
  ...columnasDeLaEspecie(opciones),
  { clave: 'diaDeVencimiento', titulo: 'Día de vencimiento', requerido: false, tipo: 'entero' },
  { clave: 'mesesDeRentaAnticipada', titulo: 'Meses de renta anticipada', requerido: false, tipo: 'entero' },
];

const columnasDelDocumento: Columna[] = [
  { clave: 'iusiACargoDe', titulo: 'IUSI a cargo de', requerido: true, tipo: 'lista', opciones: QUIEN_PAGA_EL_IUSI },
  {
    clave: 'tipoDeDocumento',
    titulo: 'Tipo de documento',
    requerido: false,
    tipo: 'lista',
    opciones: TIPOS_DE_DOCUMENTO,
  },
  { clave: 'documento', titulo: 'Documento', requerido: false, tipo: 'texto' },
  { clave: 'inscrito', titulo: 'Inscrito en el registro', requerido: false, tipo: 'siNo' },
  { clave: 'fechaDeInscripcion', titulo: 'Fecha de inscripción', requerido: false, tipo: 'fecha' },
  { clave: 'datosDeInscripcion', titulo: 'Datos de inscripción', requerido: false, tipo: 'texto' },
  { clave: 'observaciones', titulo: 'Observaciones', requerido: false, tipo: 'texto' },
];

/**
 * Las columnas del Excel de contratos de tenencia: una fila por contrato, con la contraparte por NIT o nombre y las
 * parcelas por código. Al importar, cada fila pasa por el mismo caso de uso que el formulario (sin abrir el uso cedido).
 */
export const columnasDeContratos = (opciones: OpcionesDeContratos): Columna[] => [
  ...columnasDeLaTenencia(opciones.localidadId),
  ...columnasDeLaRenta(opciones),
  ...columnasDelDocumento,
];
