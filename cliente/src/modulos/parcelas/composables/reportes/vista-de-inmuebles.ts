import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import type {
  FilaDeInmuebleDeReporte,
  PagadorDelIusi,
  ReporteDeInmueblesYValores,
  ValorDeReporte,
} from '../../servicios/tipos-de-reportes';
import {
  ETIQUETAS_DE_CLASE,
  ETIQUETAS_DE_PAGADOR_DEL_IUSI,
  ETIQUETAS_DE_TITULARIDAD,
  etiquetaDe,
} from './etiquetas-de-parcelas';
import type { ColumnaDeVista, FilaDeVista, Formatos, VistaDeReporte } from './tipos-de-vista';

const COLUMNAS_DE_INMUEBLES: ColumnaDeVista[] = [
  { clave: 'inmueble', titulo: 'Inmueble' },
  { clave: 'localidad', titulo: 'Localidad' },
  { clave: 'matricula', titulo: 'Matrícula' },
  { clave: 'titularidad', titulo: 'Titularidad' },
  { clave: 'matriculaFiscal', titulo: 'Matrícula fiscal' },
  { clave: 'codigoCatastral', titulo: 'Código catastral' },
  { clave: 'valorFiscal', titulo: 'Valor de matrícula fiscal', derecha: true },
  { clave: 'avaluoFiscal', titulo: 'Avalúo fiscal' },
  { clave: 'valorCatastro', titulo: 'Valor de catastro municipal', derecha: true },
  { clave: 'avaluoCatastro', titulo: 'Avalúo de catastro' },
  { clave: 'categoria', titulo: 'Categoría del IUSI' },
  { clave: 'iusi', titulo: 'Quién paga el IUSI' },
];

/** «hace 18 meses»; el avalúo de este mes dice «de este mes». */
export function antiguedadEnTexto(meses: number): string {
  if (meses <= 0) return 'de este mes';
  return meses === 1 ? 'hace 1 mes' : `hace ${meses} meses`;
}

/** El total y, entre paréntesis, de qué se compone (terreno, construcciones, cultivos permanentes). */
export function valorDe(valor: ValorDeReporte | null, formatos: Formatos): string {
  if (!valor) return 'Sin valor';
  const partes: [string, string | null][] = [
    ['terreno', valor.valorTerreno],
    ['construcciones', valor.valorConstrucciones],
    ['cultivos permanentes', valor.valorCultivosPermanentes],
  ];
  const desglose = partes
    .filter(([, monto]) => monto !== null)
    .map(([nombre, monto]) => `${nombre} ${formatos.monto(monto)}`)
    .join(' · ');
  const total = formatos.monto(valor.valorTotal);
  return desglose ? `${total} (${desglose})` : total;
}

const avaluoDe = (valor: ValorDeReporte | null, formatos: Formatos): string =>
  valor ? `${formatos.fecha(valor.vigenteDesde)} (${antiguedadEnTexto(valor.antiguedadEnMeses)})` : '—';

function pagador(contrato: PagadorDelIusi): string {
  const clase = etiquetaDe(ETIQUETAS_DE_CLASE, contrato.clase);
  const quien = etiquetaDe(ETIQUETAS_DE_PAGADOR_DEL_IUSI, contrato.iusiACargoDe);
  return `${quien} (${clase} ${numeroConAnio(contrato.contratoNumero, contrato.contratoAnio, '/')})`;
}

function filaDeInmueble(fila: FilaDeInmuebleDeReporte, formatos: Formatos): FilaDeVista {
  const matricula = fila.situacionRegistral === 'posesorio' ? 'Posesorio, sin inscribir' : fila.matricula;
  return {
    id: fila.inmuebleId,
    celdas: {
      inmueble: fila.nombre,
      localidad: formatos.texto(fila.localidadNombre),
      matricula: formatos.texto(matricula),
      titularidad: etiquetaDe(ETIQUETAS_DE_TITULARIDAD, fila.titularidad),
      matriculaFiscal: formatos.texto(fila.matriculaFiscal),
      codigoCatastral: formatos.texto(fila.codigoCatastral),
      valorFiscal: valorDe(fila.valorDeMatriculaFiscal, formatos),
      avaluoFiscal: avaluoDe(fila.valorDeMatriculaFiscal, formatos),
      valorCatastro: valorDe(fila.valorDeCatastroMunicipal, formatos),
      avaluoCatastro: avaluoDe(fila.valorDeCatastroMunicipal, formatos),
      categoria: formatos.texto(fila.categoriaIusi),
      iusi: fila.pagadoresDelIusi.length ? fila.pagadoresDelIusi.map(pagador).join('; ') : '—',
    },
  };
}

/** Inmuebles y valores: las dos series de valor con la antigüedad del avalúo, la categoría del IUSI y quién lo paga. */
export function vistaDeInmueblesYValores(reporte: ReporteDeInmueblesYValores, formatos: Formatos): VistaDeReporte {
  return {
    cifras: [
      { etiqueta: 'A la fecha', valor: formatos.fecha(reporte.fecha) },
      { etiqueta: 'Inmuebles', valor: String(reporte.filas.length) },
      {
        etiqueta: 'Sin valor de matrícula fiscal',
        valor: String(reporte.filas.filter((fila) => fila.valorDeMatriculaFiscal === null).length),
      },
    ],
    totales: null,
    tabla: {
      descripcion: 'Inmuebles con el valor vigente de matrícula fiscal y de catastro municipal, y quién paga el IUSI',
      columnas: COLUMNAS_DE_INMUEBLES,
      filas: reporte.filas.map((fila) => filaDeInmueble(fila, formatos)),
    },
  };
}
