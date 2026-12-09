import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';
import { UNIDADES_EN_EXCEL } from './ciclos.columnas.js';

type Opciones = () => Promise<OpcionDeReferencia[]>;

/** Las referencias que se eligen por nombre (o código) en el Excel de plantaciones. */
export interface OpcionesDePlantaciones {
  localidades: Opciones;
  cultivos: Opciones;
  parcelas: Opciones;
}

const referencia = (
  clave: string,
  titulo: string,
  { campoDeNombre, opciones }: { campoDeNombre: string; opciones: Opciones },
): Columna => ({ clave, titulo, requerido: true, tipo: 'referencia', campoDeNombre, tambienPorCodigo: true, opciones });

/**
 * Las columnas del Excel de plantaciones: una fila por parcela. Las filas de un mismo código van juntas: la primera crea
 * la plantación (con su ciclo de formación) y las siguientes le suman su parcela.
 */
export const columnasDePlantaciones = (opciones: OpcionesDePlantaciones): Columna[] => [
  { clave: 'codigo', titulo: 'Código', requerido: true, tipo: 'texto' },
  referencia('localidadId', 'Localidad', { campoDeNombre: 'localidadNombre', opciones: opciones.localidades }),
  referencia('cultivoId', 'Cultivo', { campoDeNombre: 'cultivoNombre', opciones: opciones.cultivos }),
  { clave: 'fechaDeSiembra', titulo: 'Fecha de siembra', requerido: true, tipo: 'fecha' },
  { clave: 'plantas', titulo: 'Plantas', requerido: false, tipo: 'entero' },
  { clave: 'distanciamiento', titulo: 'Distanciamiento', requerido: false, tipo: 'texto' },
  { clave: 'observaciones', titulo: 'Observaciones', requerido: false, tipo: 'texto' },
  referencia('parcelaId', 'Parcela', { campoDeNombre: 'parcelaCodigo', opciones: opciones.parcelas }),
  { clave: 'cantidad', titulo: 'Superficie', requerido: true, tipo: 'decimal' },
  { clave: 'unidad', titulo: 'Unidad de la superficie', requerido: true, tipo: 'lista', opciones: UNIDADES_EN_EXCEL },
  { clave: 'varasPorLadoDeCuerda', titulo: 'Varas por lado de la cuerda', requerido: false, tipo: 'entero' },
];
