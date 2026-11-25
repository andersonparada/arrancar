import type {
  ActivosPorUbicacion,
  EnBodegaODesasignados,
  ExistenciasDeBienesDeUso,
  RevisionDeActivos,
} from '../../servicios/tipos-de-reportes-de-bienes';
import { ETIQUETAS_DE_TIPO, etiquetaDe } from './etiquetas-de-reporte';
import { nombreDeMes } from './meses';
import { columna as c, type ResultadoDeReporte } from './tipos-de-reporte';

const siNo = (valor: boolean, texto: string): string => (valor ? texto : '');

const COLUMNAS_DE_UBICACION = [
  ...[c('codigo', 'Código'), c('descripcion', 'Descripción'), c('claseNombre', 'Clase'), c('tipoDeRegistro', 'Tipo')],
  ...[c('cantidad', 'Cantidad', 'numero'), c('numeroDeSerie', 'Serie'), c('placa', 'Placa')],
  ...[c('localidadNombre', 'Localidad'), c('departamentoNombre', 'Departamento'), c('responsable', 'Responsable')],
  c('enBodega', 'En bodega'),
];

/** Activos por localidad y responsable: la lista para el inventario y para las responsivas. */
export function armarPorUbicacion(dto: ActivosPorUbicacion): ResultadoDeReporte {
  const filas = dto.filas.map((fila) => ({
    ...fila,
    tipoDeRegistro: etiquetaDe(ETIQUETAS_DE_TIPO, fila.tipoDeRegistro),
    enBodega: siNo(fila.enBodega, 'Sí'),
  }));
  return {
    lineas: [],
    totales: [{ etiqueta: 'Unidades', valor: dto.totalDeUnidades, tipo: 'numero' }],
    secciones: [{ columnas: COLUMNAS_DE_UBICACION, filas, pie: { codigo: 'Total', cantidad: dto.totalDeUnidades } }],
  };
}

const COLUMNAS_DE_REVISION = [
  ...[c('codigo', 'Código'), c('descripcion', 'Descripción'), c('claseNombre', 'Clase')],
  ...[c('fechaDeAdquisicion', 'Adquirido', 'fecha'), c('fechaDeInicioDeUso', 'En uso desde', 'fecha')],
  ...[c('costo', 'Costo', 'monto'), c('valorEnLibros', 'Valor en libros', 'monto')],
  c('mesesDeAntiguedad', 'Meses', 'numero'),
];

/** Totalmente depreciados en uso y obras en construcción comparten forma: cambian los meses que cuentan. */
export function armarRevision(dto: RevisionDeActivos): ResultadoDeReporte {
  return {
    lineas: [`Corte: ${nombreDeMes(dto.corte)}`],
    totales: [{ etiqueta: 'Activos', valor: dto.filas.length, tipo: 'numero' }],
    secciones: [{ columnas: COLUMNAS_DE_REVISION, filas: dto.filas }],
  };
}

const COLUMNAS_DE_EXISTENCIAS = [
  ...[c('claseNombre', 'Clase'), c('descripcion', 'Descripción'), c('marca', 'Marca'), c('modelo', 'Modelo')],
  ...[c('tipoDeRegistro', 'Tipo'), c('unidadesTotales', 'Unidades', 'numero'), c('enBodega', 'En bodega', 'numero')],
  ...[c('entregadas', 'Entregadas', 'numero'), c('enConstruccion', 'En construcción', 'numero')],
  ...[c('costo', 'Costo', 'monto'), c('valorEnLibros', 'Valor en libros', 'monto'), c('sinSerie', 'Sin serie')],
  c('altaConjunta', 'Alta conjunta'),
];

/** Las existencias de bienes de uso: el «stock» por grupo, con el tipo de registro en su propia columna. */
export function armarExistencias(dto: ExistenciasDeBienesDeUso): ResultadoDeReporte {
  const filas = dto.filas.map((fila) => ({
    ...fila,
    tipoDeRegistro: etiquetaDe(ETIQUETAS_DE_TIPO, fila.tipoDeRegistro),
    sinSerie: siNo(fila.conUnidadesSinSerie, 'Sin serie'),
    altaConjunta: siNo(fila.altaConjuntaId !== null, 'Sí'),
  }));
  const { total } = dto;
  return {
    lineas: [],
    totales: [
      { etiqueta: 'Unidades', valor: total.unidadesTotales, tipo: 'numero' },
      { etiqueta: 'En bodega', valor: total.enBodega, tipo: 'numero' },
      { etiqueta: 'Entregadas', valor: total.entregadas, tipo: 'numero' },
      { etiqueta: 'En construcción', valor: total.enConstruccion, tipo: 'numero' },
    ],
    secciones: [{ columnas: COLUMNAS_DE_EXISTENCIAS, filas, pie: { claseNombre: 'Total', ...total } }],
  };
}

const COLUMNAS_DE_BODEGA = [
  ...[c('codigo', 'Código'), c('descripcion', 'Descripción'), c('claseNombre', 'Clase'), c('tipoDeRegistro', 'Tipo')],
  ...[c('cantidad', 'Cantidad', 'numero'), c('localidadNombre', 'Localidad'), c('responsable', 'Responsable')],
  ...[c('desde', 'En bodega desde', 'fecha'), c('mesesEnBodega', 'Meses', 'numero'), c('ocioso', 'Ocioso')],
  c('valorEnLibros', 'Valor en libros', 'monto'),
];

/** En bodega o sin asignar: resalta los que pasan del aviso que la empresa configuró. */
export function armarEnBodega(dto: EnBodegaODesasignados): ResultadoDeReporte {
  const filas = dto.filas.map((fila) => ({
    ...fila,
    tipoDeRegistro: etiquetaDe(ETIQUETAS_DE_TIPO, fila.tipoDeRegistro),
    ocioso: siNo(fila.ocioso, 'Ocioso'),
  }));
  const resaltadas = dto.filas.flatMap((fila, indice) => (fila.pasaDelAviso ? [indice] : []));
  return {
    lineas: [],
    totales: [
      { etiqueta: 'Bienes', valor: dto.filas.length, tipo: 'numero' },
      { etiqueta: 'Pasan del aviso', valor: resaltadas.length, tipo: 'numero' },
    ],
    secciones: [{ columnas: COLUMNAS_DE_BODEGA, filas, resaltadas }],
    nota: `Las filas resaltadas llevan ${dto.mesesDeAviso} meses o más guardadas: conviene darles destino o revisar si siguen siendo útiles.`,
  };
}
