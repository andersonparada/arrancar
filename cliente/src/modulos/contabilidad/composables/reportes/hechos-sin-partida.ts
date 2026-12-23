import { rotular } from './filtros-de-reporte';

/** Los nombres que no se leen bien a partir de la clave del evento. */
const NOMBRES: Partial<Record<string, string>> = {
  'activos-fijos.linea_descartada': 'Activos fijos · línea descartada',
  'activos-fijos.linea_devuelta': 'Activos fijos · línea devuelta',
  'activos-fijos.concepto_de_gasto_completado': 'Activos fijos · concepto de gasto completado',
};

export const nombreDelHecho = (nombre: string): string => NOMBRES[nombre] ?? rotular(nombre.replaceAll('.', ' · '));

/** Dónde se corrige un error: la pantalla del módulo que tiene el dato que falta. */
export interface ArregloDeHecho {
  ruta: string;
  permiso: string;
  texto: string;
}

const ARREGLOS: Partial<Record<string, ArregloDeHecho>> = {
  concepto_de_gasto_pendiente: {
    ruta: 'activos-fijos.por-capitalizar',
    permiso: 'activos-fijos.bandeja.ver',
    texto: 'Completar en «Por capitalizar»',
  },
};

export const arregloDelHecho = (codigo: string | null | undefined): ArregloDeHecho | null =>
  (codigo ? ARREGLOS[codigo] : null) ?? null;
