import type { ActivosPorUbicacionDto } from '../aplicacion/dto/reportes.dto.js';
import type {
  EnBodegaODesasignadosDto,
  ExistenciasDeBienesDeUsoDto,
  ResponsivaPorResponsableDto,
} from '../aplicacion/dto/reportes-de-bienes-de-uso.dto.js';
import { dinero, entero, fecha, siNo, texto, type ExcelDeReporte, type FilaPlana } from './columnas-de-reporte.js';

const porUbicacion: ExcelDeReporte<ActivosPorUbicacionDto> = {
  nombre: 'Activos por localidad y responsable',
  archivo: 'activos-por-localidad-y-responsable',
  columnas: [
    ...[texto('codigo', 'Código'), texto('descripcion', 'Descripción'), texto('claseNombre', 'Clase')],
    ...[texto('tipoDeRegistro', 'Tipo de registro'), entero('cantidad', 'Cantidad')],
    ...[texto('numeroDeSerie', 'Serie'), texto('placa', 'Placa'), siNo('enBodega', 'En bodega')],
    ...[
      texto('localidadNombre', 'Localidad'),
      texto('departamentoNombre', 'Departamento'),
      texto('responsable', 'Responsable'),
    ],
  ],
  filas: (datos) => [...datos.filas, { codigo: 'TOTAL', cantidad: datos.totalDeUnidades }],
};

const existencias: ExcelDeReporte<ExistenciasDeBienesDeUsoDto> = {
  nombre: 'Existencias de bienes de uso',
  archivo: 'existencias-de-bienes-de-uso',
  columnas: [
    ...[
      texto('claseNombre', 'Clase'),
      texto('descripcion', 'Descripción'),
      texto('marca', 'Marca'),
      texto('modelo', 'Modelo'),
    ],
    ...[
      texto('tipoDeRegistro', 'Tipo de registro'),
      entero('unidadesTotales', 'Unidades'),
      entero('enBodega', 'En bodega'),
    ],
    ...[
      entero('entregadas', 'Entregadas'),
      entero('enConstruccion', 'En construcción'),
      siNo('conUnidadesSinSerie', 'Sin serie'),
    ],
    ...[dinero('costo', 'Costo'), dinero('valorEnLibros', 'Valor en libros')],
  ],
  filas: (datos) => [...datos.filas, { descripcion: 'TOTAL', ...datos.total }],
};

const enBodega: ExcelDeReporte<EnBodegaODesasignadosDto> = {
  nombre: 'En bodega o sin asignar',
  archivo: 'en-bodega-o-sin-asignar',
  columnas: [
    ...[texto('codigo', 'Código'), texto('descripcion', 'Descripción'), texto('claseNombre', 'Clase')],
    ...[texto('tipoDeRegistro', 'Tipo de registro'), entero('cantidad', 'Cantidad'), siNo('enBodega', 'En bodega')],
    ...[texto('localidadNombre', 'Localidad'), texto('responsable', 'Responsable'), fecha('desde', 'Desde')],
    ...[entero('mesesEnBodega', 'Meses'), siNo('ocioso', 'Ocioso'), dinero('valorEnLibros', 'Valor en libros')],
    siNo('pasaDelAviso', 'Pasa del aviso'),
  ],
  filas: (datos) => datos.filas,
};

const responsiva: ExcelDeReporte<ResponsivaPorResponsableDto> = {
  nombre: 'Responsiva',
  archivo: 'responsiva-por-responsable',
  columnas: [
    ...[texto('responsable', 'Responsable'), texto('codigo', 'Código'), texto('descripcion', 'Descripción')],
    ...[texto('numeroDeSerie', 'Serie'), texto('placa', 'Placa'), entero('cantidad', 'Cantidad')],
    ...[texto('localidadNombre', 'Localidad'), texto('departamentoNombre', 'Departamento')],
    ...[fecha('fechaDeEntrega', 'Entregado'), texto('firma', 'Firma')],
  ],
  filas: ({ titulo, fecha: hoy, responsables }) => [
    { responsable: titulo, descripcion: `Al ${hoy}` },
    ...responsables.flatMap(({ responsable, bienes, totalDeUnidades }): FilaPlana[] => [
      ...bienes.map((bien) => ({ responsable, ...bien })),
      { responsable, descripcion: 'Total de unidades', cantidad: totalDeUnidades, firma: '________________' },
    ]),
  ],
};

export const excelDeBienes = { porUbicacion, existencias, enBodega, responsiva };
