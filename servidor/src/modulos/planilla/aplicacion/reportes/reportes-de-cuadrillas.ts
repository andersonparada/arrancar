import type { SeccionDeReporte } from '../dto/reporte.dto.js';
import {
  columna,
  type DefinicionDeReporte,
  type FuentesDeReporte,
  type LecturaDeReporte,
} from './definicion-de-reporte.js';
import type { FiltroDeReporte } from '../dto/reporte.dto.js';

const CANTIDADES = [columna('jornales', 'Jornales'), columna('unidades', 'Unidades')];

const POR_CUADRILLA = {
  clave: 'por-cuadrilla',
  titulo: 'Resumen por cuadrilla',
  columnas: [
    columna('cuadrilla', 'Cuadrilla'),
    columna('jornadas', 'Jornadas', 'entero'),
    columna('personas', 'Personas', 'entero'),
    ...CANTIDADES,
    columna('unidad', 'Unidad'),
  ],
  notas: [],
};

const PERSONAS_DE_CADA_JORNADA = {
  clave: 'personas',
  titulo: 'Personas de cada jornada',
  columnas: [
    columna('fecha', 'Fecha', 'fecha'),
    columna('cuadrilla', 'Cuadrilla'),
    columna('codigo', 'Código'),
    columna('nombre', 'Nombre'),
    ...CANTIDADES,
    columna('cobro', 'Cómo cobró'),
  ],
  notas: ['Lo que cobró cada persona está en su recibo.'],
};

/** Las secciones van sin dinero: en ellas no se ocultan las columnas de montos. */
const seccionesDe = async ({ cuadrillas }: FuentesDeReporte, filtro: FiltroDeReporte): Promise<SeccionDeReporte[]> => [
  { ...POR_CUADRILLA, filas: await cuadrillas.resumenPorCuadrilla(filtro) },
  { ...PERSONAS_DE_CADA_JORNADA, filas: await cuadrillas.personasDeCadaJornada(filtro) },
];

async function leer(fuentes: FuentesDeReporte, filtro: FiltroDeReporte): Promise<LecturaDeReporte> {
  return { filas: await fuentes.cuadrillas.jornadas(filtro), secciones: await seccionesDe(fuentes, filtro) };
}

export const cuadrillasYSusJornadas: DefinicionDeReporte = {
  clave: 'cuadrillas',
  titulo: 'Cuadrillas y sus jornadas',
  conMontos: false,
  columnas: [
    columna('fecha', 'Fecha', 'fecha'),
    columna('cuadrilla', 'Cuadrilla'),
    columna('clase', 'Clase'),
    columna('localidad', 'Localidad'),
    columna('grupo', 'Grupo de pago'),
    columna('personas', 'Personas', 'entero'),
    ...CANTIDADES,
    columna('unidad', 'Unidad'),
    columna('situacion', 'Situación'),
    columna('repartidaPor', 'Repartida por'),
    columna('montoEsperado', 'Monto esperado del contratista', 'dinero'),
  ],
  sumar: ['montoEsperado'],
  notas: [
    'Muestra solo lo de las localidades y los grupos de pago a los que usted tiene acceso, sin las jornadas anuladas.',
    'El monto esperado del contratista sirve para revisar su factura: no es un pago ni un gasto registrado.',
  ],
  leer: (fuentes, _operador, filtro) => leer(fuentes, filtro),
};
