import { numeroConAnio } from '../../core/compartido/dominio/numero-con-anio.js';
import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type {
  FilaDeInmuebleDeReporteDto,
  ReporteDeInmueblesYValoresDto,
  ValorDeReporteDto,
} from '../aplicacion/dto/reportes.dto.js';
import { dinero, entero, fecha, NOTA_DE_ALCANCE, ROTULOS, rotulo, texto } from './columnas-de-reporte.js';

/** Las celdas de una serie de valores (matrícula fiscal o catastro municipal). */
interface CeldasDeSerie {
  desde: string | null;
  origen: string | null;
  terreno: string | null;
  construcciones: string | null;
  cultivos: string | null;
  total: string | null;
  antiguedad: number | null;
}

/** Una fila del Excel de inmuebles y valores: las dos series van lado a lado. */
export interface FilaExportadaDeInmueble {
  inmueble: string;
  situacion: string | null;
  registro: string | null;
  titularidad: string | null;
  matriculaFiscal: string | null;
  codigoCatastral: string | null;
  localidad: string | null;
  categoriaIusi: string | null;
  fiscalDesde: string | null;
  fiscalOrigen: string | null;
  fiscalTerreno: string | null;
  fiscalConstrucciones: string | null;
  fiscalCultivos: string | null;
  fiscalTotal: string | null;
  fiscalAntiguedad: number | null;
  catastroDesde: string | null;
  catastroOrigen: string | null;
  catastroTerreno: string | null;
  catastroConstrucciones: string | null;
  catastroCultivos: string | null;
  catastroTotal: string | null;
  catastroAntiguedad: number | null;
  pagaElIusi: string | null;
}

const SIN_SERIE: CeldasDeSerie = {
  desde: null,
  origen: null,
  terreno: null,
  construcciones: null,
  cultivos: null,
  total: null,
  antiguedad: null,
};

const celdasDe = (valor: ValorDeReporteDto | null): CeldasDeSerie =>
  valor === null
    ? SIN_SERIE
    : {
        desde: valor.vigenteDesde,
        origen: valor.origen,
        terreno: valor.valorTerreno,
        construcciones: valor.valorConstrucciones,
        cultivos: valor.valorCultivosPermanentes,
        total: valor.valorTotal,
        antiguedad: valor.antiguedadEnMeses,
      };

const paga = ({
  contratoNumero,
  contratoAnio,
  iusiACargoDe,
  contraparte,
}: FilaDeInmuebleDeReporteDto['pagadoresDelIusi'][number]) =>
  `Contrato ${numeroConAnio(contratoNumero, contratoAnio, '/')} (${contraparte}): ${rotulo(ROTULOS.quienPagaElIusi, iusiACargoDe)}`;

const datosDelInmueble = (fila: FilaDeInmuebleDeReporteDto) => ({
  inmueble: fila.nombre,
  situacion: rotulo(ROTULOS.situaciones, fila.situacionRegistral),
  registro: fila.matricula,
  titularidad: rotulo(ROTULOS.titularidades, fila.titularidad),
  matriculaFiscal: fila.matriculaFiscal,
  codigoCatastral: fila.codigoCatastral,
  localidad: fila.localidadNombre,
  categoriaIusi: rotulo(ROTULOS.categoriasDelIusi, fila.categoriaIusi),
  pagaElIusi: fila.pagadoresDelIusi.map(paga).join('; ') || null,
});

function seriesDelInmueble(fila: FilaDeInmuebleDeReporteDto) {
  const fiscal = celdasDe(fila.valorDeMatriculaFiscal);
  const catastro = celdasDe(fila.valorDeCatastroMunicipal);
  return {
    fiscalDesde: fiscal.desde,
    fiscalOrigen: fiscal.origen,
    fiscalTerreno: fiscal.terreno,
    fiscalConstrucciones: fiscal.construcciones,
    fiscalCultivos: fiscal.cultivos,
    fiscalTotal: fiscal.total,
    fiscalAntiguedad: fiscal.antiguedad,
    catastroDesde: catastro.desde,
    catastroOrigen: catastro.origen,
    catastroTerreno: catastro.terreno,
    catastroConstrucciones: catastro.construcciones,
    catastroCultivos: catastro.cultivos,
    catastroTotal: catastro.total,
    catastroAntiguedad: catastro.antiguedad,
  };
}

const aFila = (fila: FilaDeInmuebleDeReporteDto): FilaExportadaDeInmueble => ({
  ...datosDelInmueble(fila),
  ...seriesDelInmueble(fila),
});

export function aFilasDeInmueblesYValores(reporte: ReporteDeInmueblesYValoresDto): FilaExportadaDeInmueble[] {
  const filas = reporte.filas.map(aFila);
  if (!reporte.soloLocalidadesAsignadas) return filas;
  const { inmueble: _inmueble, ...vacia } = aFila({
    inmuebleId: '',
    nombre: '',
    situacionRegistral: 'posesorio',
    matricula: '',
    titularidad: 'propia',
    matriculaFiscal: null,
    codigoCatastral: null,
    localidadNombre: null,
    valorDeMatriculaFiscal: null,
    valorDeCatastroMunicipal: null,
    categoriaIusi: null,
    pagadoresDelIusi: [],
  });
  return [...filas, { ...vacia, inmueble: NOTA_DE_ALCANCE, situacion: null, titularidad: null, registro: null }];
}

const serie = (prefijo: string, titulo: string): Columna[] => [
  fecha(`${prefijo}Desde`, `${titulo}: vigente desde`),
  texto(`${prefijo}Origen`, `${titulo}: origen`),
  dinero(`${prefijo}Terreno`, `${titulo}: terreno`),
  dinero(`${prefijo}Construcciones`, `${titulo}: construcciones`),
  dinero(`${prefijo}Cultivos`, `${titulo}: cultivos permanentes`),
  dinero(`${prefijo}Total`, `${titulo}: total`),
  entero(`${prefijo}Antiguedad`, `${titulo}: antigüedad (meses)`),
];

export const columnasDeInmueblesYValores: Columna[] = [
  { clave: 'inmueble', titulo: 'Inmueble', requerido: true, tipo: 'texto' },
  texto('situacion', 'Situación registral'),
  texto('registro', 'Inscripción'),
  texto('titularidad', 'Titularidad'),
  texto('matriculaFiscal', 'Matrícula fiscal'),
  texto('codigoCatastral', 'Código catastral'),
  texto('localidad', 'Localidad'),
  texto('categoriaIusi', 'Categoría del IUSI'),
  ...serie('fiscal', 'Matrícula fiscal'),
  ...serie('catastro', 'Catastro municipal'),
  texto('pagaElIusi', 'Quién paga el IUSI (contratos vigentes)'),
];
