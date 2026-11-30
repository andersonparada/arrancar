import type { ClaveDeReporte } from '../../servicios/reportes.api';
import type { ReportesDeParcelas } from '../../servicios/tipos-de-reportes';
import {
  ETIQUETAS_DE_CLASE,
  ETIQUETAS_DE_ESTADO_DE_CUOTA,
  ETIQUETAS_DE_LADO,
  ETIQUETAS_DE_TITULARIDAD,
  ETIQUETAS_DE_USO,
} from './etiquetas-de-parcelas';
import type { Formatos, VistaDeReporte } from './tipos-de-vista';
import { vistaDeInmueblesYValores } from './vista-de-inmuebles';
import { vistaDeCalendarioDeRentas, vistaDeContratos } from './vistas-de-contratos';
import { vistaDeHistorialDeUsos, vistaDeParcelasIncompletas, vistaDeSuperficie } from './vistas-de-terreno';

export type TipoDeCampo = 'fecha' | 'localidad' | 'lista';

/** Un filtro del reporte: lo que pide el servidor, con el nombre que ve el operador. */
export interface CampoDeFiltro {
  clave: string;
  etiqueta: string;
  tipo: TipoDeCampo;
  /** Las opciones de una lista cerrada (valor → texto). */
  opciones?: Record<string, string>;
  ayuda?: string;
}

export interface DefinicionDeReporte<C extends ClaveDeReporte> {
  clave: C;
  /** Último tramo de la dirección. */
  ruta: string;
  titulo: string;
  descripcion: string;
  /** Lo que muestra el reporte se protege también con el permiso de su pantalla de origen. */
  permisoAdemas?: string;
  campos: CampoDeFiltro[];
  vacio: { titulo: string; descripcion: string };
  armar(datos: ReportesDeParcelas[C], formatos: Formatos): VistaDeReporte;
}

const FECHA: CampoDeFiltro = { clave: 'fecha', etiqueta: 'A la fecha', tipo: 'fecha', ayuda: 'Vacío: hoy.' };
const DESDE: CampoDeFiltro = { clave: 'desde', etiqueta: 'Desde', tipo: 'fecha' };
const HASTA: CampoDeFiltro = { clave: 'hasta', etiqueta: 'Hasta', tipo: 'fecha' };
const LOCALIDAD: CampoDeFiltro = { clave: 'localidadId', etiqueta: 'Localidad', tipo: 'localidad' };
const USO: CampoDeFiltro = { clave: 'uso', etiqueta: 'Uso', tipo: 'lista', opciones: ETIQUETAS_DE_USO };
const LADO: CampoDeFiltro = { clave: 'lado', etiqueta: 'Lado', tipo: 'lista', opciones: ETIQUETAS_DE_LADO };

export const DEFINICIONES_DE_REPORTES: { [C in ClaveDeReporte]: DefinicionDeReporte<C> } = {
  superficie: {
    clave: 'superficie',
    ruta: 'superficie-por-localidad-y-uso',
    titulo: 'Superficie por localidad y uso',
    descripcion: 'Parcelas activas sin subparcelas, por localidad y uso, en m², hectáreas y manzanas.',
    campos: [FECHA, LOCALIDAD, USO],
    vacio: { titulo: 'No hay superficie que mostrar', descripcion: 'Ninguna parcela tiene medición con este filtro.' },
    armar: vistaDeSuperficie,
  },
  historialDeUsos: {
    clave: 'historialDeUsos',
    ruta: 'historial-de-usos',
    titulo: 'Historial de usos',
    descripcion: 'Los períodos de uso de cada parcela, para incentivos forestales, rotación y auditoría.',
    campos: [DESDE, HASTA, LOCALIDAD, USO],
    vacio: { titulo: 'No hay usos en ese período', descripcion: 'Prueba con un intervalo más amplio.' },
    armar: vistaDeHistorialDeUsos,
  },
  contratos: {
    clave: 'contratos',
    ruta: 'contratos-de-tenencia',
    titulo: 'Contratos de tenencia',
    descripcion: 'Contratos vigentes: contraparte, parcelas, renta, vencimiento, inscripción e IUSI.',
    permisoAdemas: 'parcelas.contratos.ver',
    campos: [
      FECHA,
      LADO,
      { clave: 'clase', etiqueta: 'Clase', tipo: 'lista', opciones: ETIQUETAS_DE_CLASE },
      LOCALIDAD,
    ],
    vacio: { titulo: 'No hay contratos vigentes', descripcion: 'Ningún contrato rige en esa fecha con este filtro.' },
    armar: vistaDeContratos,
  },
  calendarioDeRentas: {
    clave: 'calendarioDeRentas',
    ruta: 'calendario-de-rentas',
    titulo: 'Calendario de rentas',
    descripcion: 'Las cuotas por vencimiento, con su estado y los totales por moneda y por producto.',
    permisoAdemas: 'parcelas.rentas.ver',
    campos: [
      DESDE,
      HASTA,
      LADO,
      { clave: 'estado', etiqueta: 'Estado', tipo: 'lista', opciones: ETIQUETAS_DE_ESTADO_DE_CUOTA },
      LOCALIDAD,
    ],
    vacio: { titulo: 'No hay cuotas en ese período', descripcion: 'Prueba con un intervalo más amplio o sin estado.' },
    armar: vistaDeCalendarioDeRentas,
  },
  inmueblesYValores: {
    clave: 'inmueblesYValores',
    ruta: 'inmuebles-y-valores',
    titulo: 'Inmuebles y valores',
    descripcion:
      'Valor de matrícula fiscal y de catastro municipal, antigüedad del avalúo, categoría y pagador del IUSI.',
    permisoAdemas: 'empresas.inmuebles.ver',
    campos: [
      FECHA,
      { clave: 'titularidad', etiqueta: 'Titularidad', tipo: 'lista', opciones: ETIQUETAS_DE_TITULARIDAD },
      LOCALIDAD,
    ],
    vacio: { titulo: 'No hay inmuebles', descripcion: 'Ningún inmueble coincide con este filtro.' },
    armar: vistaDeInmueblesYValores,
  },
  parcelasIncompletas: {
    clave: 'parcelasIncompletas',
    ruta: 'parcelas-incompletas',
    titulo: 'Parcelas sin inmueble o sin medición',
    descripcion: 'Control de datos incompletos: qué parcelas activas todavía necesitan completarse.',
    campos: [LOCALIDAD],
    vacio: { titulo: 'No falta ningún dato', descripcion: 'Todas las parcelas activas tienen inmueble y medición.' },
    armar: vistaDeParcelasIncompletas,
  },
};

/** Arma la vista del reporte `clave` con lo que respondió el servidor. */
export function armarVista<C extends ClaveDeReporte>(
  clave: C,
  datos: ReportesDeParcelas[C],
  formatos: Formatos,
): VistaDeReporte {
  return (DEFINICIONES_DE_REPORTES[clave] as DefinicionDeReporte<C>).armar(datos, formatos);
}

/** El permiso que decide si el reporte aparece en el menú: el de su pantalla de origen o, si no tiene, el de reportes. */
export const permisoDeMenuDe = (definicion: { permisoAdemas?: string }): string =>
  definicion.permisoAdemas ?? 'parcelas.reportes.ver';
