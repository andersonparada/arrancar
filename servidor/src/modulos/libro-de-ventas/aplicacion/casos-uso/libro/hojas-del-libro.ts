import type { HojaSimple } from '../../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import { COLUMNAS_DEL_LIBRO, esCampoDeTexto } from '../../../dominio/libro/columnas-del-libro.js';
import type { ColumnaDeDinero, FilaDelLibro } from '../../../dominio/libro/fila-del-libro.js';
import type { LibroArmado } from '../../puertos/puertos-del-libro.js';

/** Excel recibe el dinero como número con dos decimales; los centavos son enteros, así que no hay error de suma. */
const quetzales = (centavos: number): number => centavos / 100;

/** Solo el Excel la lleva: ni el libro impreso ni las cifras de la declaración cambian. */
const TITULO_DEL_DOCUMENTO_QUE_MODIFICA = 'Documento que modifica';

function hojaDeFilas(nombre: string, filas: FilaDelLibro[], { libro }: LibroArmado): HojaSimple {
  const columnas = COLUMNAS_DEL_LIBRO[libro.tipoDeLibro];
  const celda = (fila: FilaDelLibro, campo: (typeof columnas)[number]['campo']) =>
    esCampoDeTexto(campo) ? (fila[campo] ?? '') : quetzales(fila[campo]);
  return {
    nombre,
    encabezados: [...columnas.map((c) => c.titulo), TITULO_DEL_DOCUMENTO_QUE_MODIFICA],
    filas: filas.map((fila) => [...columnas.map((c) => celda(fila, c.campo)), fila.documentoQueModifica ?? '']),
  };
}

function datosDeLaEmpresa({ empresa, periodo, titulo }: LibroArmado): unknown[][] {
  return [
    ['Empresa', empresa.nombre],
    ['NIT', empresa.nit ?? ''],
    ['Período', periodo.slice(0, 7)],
    ['Libro', titulo],
  ];
}

function totalesDelPeriodo({ libro }: LibroArmado): unknown[][] {
  const { resumen } = libro;
  const montos = COLUMNAS_DEL_LIBRO[libro.tipoDeLibro].filter((c) => !esCampoDeTexto(c.campo));
  return [
    ['Totales del período', ''],
    ...montos.map((c) => [c.titulo, quetzales(resumen.totales[c.campo as ColumnaDeDinero])]),
    [],
    ['Débito fiscal del período', quetzales(resumen.debitoFiscalDelPeriodo)],
    ['Cantidad de operaciones', resumen.cantidadDeOperaciones],
    ['Monto de las operaciones', quetzales(resumen.montoDeOperaciones)],
    ['Documentos anulados por el emisor', resumen.anulados],
  ];
}

function gruposDelResumen({ libro }: LibroArmado): unknown[][] {
  return [
    ['Por tipo de documento', 'Cantidad', 'Total'],
    ...libro.resumen.porTipoDte.map((g) => [g.tipoDte ?? 'Sin tipo', g.cantidad, quetzales(g.total)]),
  ];
}

function hojaDelResumen(armado: LibroArmado): HojaSimple {
  const bloques = [datosDeLaEmpresa(armado), totalesDelPeriodo(armado), gruposDelResumen(armado)];
  const filas = bloques.flatMap((bloque, indice) => (indice === 0 ? bloque : [[], ...bloque]));
  return { nombre: 'Resumen', encabezados: ['Concepto', 'Valor'], filas };
}

/** Solo si las hay: las informativas de facturas de otro mes. */
const hojasDeOtroMes = ({ deOtroMes }: LibroArmado): HojaSimple[] =>
  deOtroMes.length === 0
    ? []
    : [
        {
          nombre: 'Facturas de otro mes',
          encabezados: ['Fuera de los totales'],
          filas: deOtroMes.map((nota) => [nota]),
        },
      ];

/** Las tres hojas del Excel: Libro, Anexo de notas de abono (fuera de los totales) y Resumen. */
export const hojasDelLibro = (armado: LibroArmado): HojaSimple[] => {
  const { filas } = armado.libro;
  return [
    hojaDeFilas(
      'Libro',
      filas.filter((f) => !f.esAnexo),
      armado,
    ),
    hojaDeFilas(
      'Anexo de notas de abono',
      filas.filter((f) => f.esAnexo),
      armado,
    ),
    hojaDelResumen(armado),
    ...hojasDeOtroMes(armado),
  ];
};
