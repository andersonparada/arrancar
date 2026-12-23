import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

const CLASES = { propia: 'Propia', contratista: 'De un contratista' };
const DOCUMENTOS = { factura: 'Factura', factura_especial: 'Factura especial' };

type Opciones = () => Promise<OpcionDeReferencia[]>;

export interface OpcionesDeCuadrillas {
  localidades: Opciones;
  grupos: Opciones;
  puestos: Opciones;
  trabajadores: Opciones;
  conceptos: Opciones;
  terceros: Opciones;
}

const texto = (clave: string, titulo: string, requerido = false): Columna => ({
  clave,
  titulo,
  requerido,
  tipo: 'texto',
});

const referencia = (
  { clave, titulo, campoDeNombre }: { clave: string; titulo: string; campoDeNombre: string },
  opciones: Opciones,
): Columna => ({ clave, titulo, requerido: false, tipo: 'referencia', campoDeNombre, opciones });

const columnasDeLasPropias = (opciones: OpcionesDeCuadrillas): Columna[] => [
  referencia({ clave: 'grupoDePagoId', titulo: 'Grupo de pago', campoDeNombre: 'grupoDePagoNombre' }, opciones.grupos),
  referencia({ clave: 'puestoId', titulo: 'Puesto', campoDeNombre: 'puestoNombre' }, opciones.puestos),
  referencia(
    { clave: 'encargadoTrabajadorId', titulo: 'Encargado', campoDeNombre: 'encargadoNombre' },
    opciones.trabajadores,
  ),
  referencia(
    { clave: 'conceptoDeUnidadesId', titulo: 'Concepto de unidades', campoDeNombre: 'conceptoNombre' },
    opciones.conceptos,
  ),
  texto('unidad', 'Unidad'),
  texto('descripcionDelHecho', 'Hecho que da fin al trabajo'),
];

const columnasDelContratista = (opciones: OpcionesDeCuadrillas): Columna[] => [
  referencia(
    { clave: 'contratistaTerceroId', titulo: 'Contratista', campoDeNombre: 'contratistaNombre' },
    opciones.terceros,
  ),
  texto('numeroPatronalDelContratista', 'Número patronal del contratista'),
  { clave: 'contratoEscrito', titulo: 'Contrato escrito', requerido: false, tipo: 'siNo' },
  { clave: 'mediosPropios', titulo: 'Medios propios', requerido: false, tipo: 'siNo' },
  { clave: 'empresaDirigeElTrabajo', titulo: 'La empresa dirige el trabajo', requerido: false, tipo: 'siNo' },
  { clave: 'documentoDeCobro', titulo: 'Documento de cobro', requerido: false, tipo: 'lista', opciones: DOCUMENTOS },
  { clave: 'tarifaDiaria', titulo: 'Tarifa por día', requerido: false, tipo: 'decimal' },
  { clave: 'tarifaPorUnidad', titulo: 'Tarifa por unidad', requerido: false, tipo: 'decimal' },
];

/** Las columnas del Excel del catálogo: los mismos datos del formulario (§39.13). */
export const columnasDeCuadrillas = (opciones: OpcionesDeCuadrillas): Columna[] => [
  texto('nombre', 'Nombre', true),
  { clave: 'clase', titulo: 'Clase', requerido: true, tipo: 'lista', opciones: CLASES },
  {
    clave: 'localidadId',
    titulo: 'Localidad',
    requerido: true,
    tipo: 'referencia',
    campoDeNombre: 'localidadNombre',
    tambienPorCodigo: true,
    opciones: opciones.localidades,
  },
  ...columnasDeLasPropias(opciones),
  ...columnasDelContratista(opciones),
  { clave: 'vigenteDesde', titulo: 'Vigente desde', requerido: true, tipo: 'fecha' },
  { clave: 'vigenteHasta', titulo: 'Vigente hasta', requerido: false, tipo: 'fecha' },
  texto('observaciones', 'Observaciones'),
];

export const columnasDeCuadrillasSoloAlExportar: Columna[] = [
  texto('estado', 'Estado'),
  texto('avisosEnTexto', 'Avisos'),
];
