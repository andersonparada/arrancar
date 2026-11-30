import {
  ETIQUETAS_DE_ESTADO,
  ETIQUETAS_DE_MOVIMIENTO,
  ETIQUETAS_DE_TIPO,
  opcionesDeEtiquetas,
} from './etiquetas-de-reporte';
import type { CampoDeFiltro, DefinicionDeReporte } from './tipos-de-reporte';

const CORTE: CampoDeFiltro = {
  clave: 'corte',
  etiqueta: 'Corte',
  tipo: 'corte',
  ayuda: 'Un mes ya cerrado. Sin elegir, se usa el último mes cerrado.',
};
const CLASE: CampoDeFiltro = { clave: 'claseId', etiqueta: 'Clase', tipo: 'catalogo', catalogo: 'clase' };
const LOCALIDAD: CampoDeFiltro = {
  clave: 'localidadId',
  etiqueta: 'Localidad',
  tipo: 'catalogo',
  catalogo: 'localidad',
};
const DEPARTAMENTO: CampoDeFiltro = {
  clave: 'departamentoId',
  etiqueta: 'Departamento',
  tipo: 'catalogo',
  catalogo: 'departamento',
};
const RESPONSABLE: CampoDeFiltro = {
  clave: 'responsable',
  etiqueta: 'Responsable',
  tipo: 'texto',
  ayuda: 'Parte del nombre de quien tiene el bien a su cargo.',
};
const TIPO_DE_REGISTRO: CampoDeFiltro = {
  clave: 'tipoDeRegistro',
  etiqueta: 'Tipo de registro',
  tipo: 'opciones',
  opciones: opcionesDeEtiquetas(ETIQUETAS_DE_TIPO),
};

const desdeHastaMeses = (): CampoDeFiltro[] => [
  { clave: 'desde', etiqueta: 'Desde el mes', tipo: 'mes', requerido: true },
  { clave: 'hasta', etiqueta: 'Hasta el mes', tipo: 'mes', requerido: true },
];

const DEFINICIONES_DE_LIBROS: DefinicionDeReporte[] = [
  {
    ...{ clave: 'registro', ruta: 'registro-de-activos', titulo: 'Registro de activos fijos' },
    descripcion:
      'El auxiliar de activos al cierre de un mes, el que cuadra con el mayor: costo, depreciación y saldos.',
    campos: [
      CORTE,
      CLASE,
      LOCALIDAD,
      { clave: 'estado', etiqueta: 'Estado', tipo: 'opciones', opciones: opcionesDeEtiquetas(ETIQUETAS_DE_ESTADO) },
    ],
  },
  {
    ...{ clave: 'depreciacion', ruta: 'depreciacion-del-periodo', titulo: 'Depreciación del período' },
    descripcion: 'Las cuotas contables y fiscales de los meses cerrados, por activo, clase, localidad y departamento.',
    campos: [
      ...desdeHastaMeses(),
      {
        ...{ clave: 'libro', etiqueta: 'Libro', tipo: 'opciones' },
        opciones: [
          { valor: '', texto: 'Contable y fiscal' },
          { valor: 'contable', texto: 'Solo contable' },
          { valor: 'fiscal', texto: 'Solo fiscal' },
        ],
      },
    ],
  },
  {
    ...{ clave: 'cuadro', ruta: 'cuadro-fiscal-y-contable', titulo: 'Cuadro fiscal y contable' },
    descripcion: 'Valor en libros contra valor fiscal por depreciar, con la diferencia temporaria de cada activo.',
    campos: [
      CORTE,
      {
        clave: 'anio',
        etiqueta: 'Año',
        tipo: 'numero',
        ayuda: 'Para la depreciación fiscal del año. Si lo deja vacío, es el año del corte.',
      },
    ],
  },
];

const DEFINICIONES_DE_PERIODO: DefinicionDeReporte[] = [
  {
    ...{ clave: 'movimientos', ruta: 'movimientos-del-periodo', titulo: 'Movimientos del período' },
    descripcion: 'Altas, costos, mejoras, traslados, bajas y ventas, con su resultado contable y fiscal.',
    campos: [
      { clave: 'desde', etiqueta: 'Desde', tipo: 'fecha', requerido: true },
      { clave: 'hasta', etiqueta: 'Hasta', tipo: 'fecha', requerido: true },
      {
        ...{ clave: 'tipo', etiqueta: 'Tipo de movimiento', tipo: 'opciones' },
        opciones: opcionesDeEtiquetas(ETIQUETAS_DE_MOVIMIENTO),
      },
    ],
  },
  {
    ...{ clave: 'totalmenteDepreciados', ruta: 'totalmente-depreciados', titulo: 'Totalmente depreciados en uso' },
    descripcion: 'Activos que ya agotaron su costo y siguen en uso: para revisar sus vidas útiles.',
    campos: [CORTE],
  },
  {
    ...{ clave: 'obras', ruta: 'obras-en-construccion', titulo: 'Obras en construcción' },
    descripcion: 'Activos que todavía no se ponen en uso, con los meses que llevan: para revisar las obras viejas.',
    campos: [CORTE],
  },
];

const DEFINICIONES_DE_BIENES: DefinicionDeReporte[] = [
  {
    ...{
      clave: 'porUbicacion',
      ruta: 'activos-por-localidad-y-responsable',
      titulo: 'Activos por localidad y responsable',
    },
    descripcion: 'La lista para el inventario: qué hay en cada lugar y a cargo de quién.',
    campos: [LOCALIDAD, DEPARTAMENTO, RESPONSABLE],
  },
  {
    ...{ clave: 'existencias', ruta: 'existencias-de-bienes-de-uso', titulo: 'Existencias de bienes de uso' },
    descripcion:
      'Las unidades por clase, descripción, marca y modelo: cuántas hay en bodega y cuántas están entregadas.',
    campos: [
      CLASE,
      LOCALIDAD,
      TIPO_DE_REGISTRO,
      {
        ...{ clave: 'soloEnBodega', etiqueta: 'Qué unidades', tipo: 'opciones' },
        opciones: [
          { valor: '', texto: 'Todas' },
          { valor: 'true', texto: 'Solo las que están en bodega' },
        ],
      },
    ],
  },
  {
    ...{ clave: 'enBodega', ruta: 'en-bodega', titulo: 'En bodega o sin asignar' },
    descripcion: 'Bienes en uso que nadie tiene a su cargo, con los meses que llevan guardados (NIIF sección 27).',
    campos: [
      LOCALIDAD,
      CLASE,
      {
        clave: 'mesesMinimos',
        etiqueta: 'Meses mínimos en bodega',
        tipo: 'numero',
        ayuda: 'Solo los que llevan al menos estos meses.',
      },
    ],
  },
];

/** Los reportes de cuadro, de revisión y de bienes, en el orden del menú. La responsiva tiene su propia página. */
export const DEFINICIONES_DE_REPORTES: DefinicionDeReporte[] = [
  ...DEFINICIONES_DE_LIBROS,
  ...DEFINICIONES_DE_PERIODO,
  ...DEFINICIONES_DE_BIENES,
];

export const DEFINICION_DE_RESPONSIVA: DefinicionDeReporte = {
  ...{ clave: 'responsiva', ruta: 'responsiva', titulo: 'Responsiva por responsable' },
  descripcion:
    'Todo lo que tiene a su cargo cada persona, con espacio para firmar. Imprímala y guárdela con el expediente.',
  campos: [
    { ...RESPONSABLE, ayuda: 'Parte del nombre de la persona. Sin escribir, salen todos los responsables.' },
    LOCALIDAD,
  ],
};

export const definicionDe = (clave: string): DefinicionDeReporte | undefined =>
  [...DEFINICIONES_DE_REPORTES, DEFINICION_DE_RESPONSIVA].find((definicion) => definicion.clave === clave);
