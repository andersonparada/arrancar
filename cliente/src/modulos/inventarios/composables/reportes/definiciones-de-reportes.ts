import type { Consulta } from '@/modulos/core/servicios/cliente-http';
import { fechaDeHoy } from '../compartido/fechas';

/** Los filtros que puede tener un reporte; cada reporte usa solo algunos. */
export type CampoDeFiltro =
  | 'articuloId'
  | 'bodegaId'
  | 'categoriaId'
  | 'tipoDeInventario'
  | 'corte'
  | 'desde'
  | 'hasta'
  | 'anio'
  | 'semestre'
  | 'dias'
  | 'sinMovimientoMeses';

/** Todo se escribe como texto (o `null` en los selectores); `consultaDe` lo convierte para el servidor. */
export interface FiltrosDeReporte {
  articuloId: string | null;
  bodegaId: string | null;
  categoriaId: string | null;
  tipoDeInventario: string | null;
  corte: string;
  desde: string;
  hasta: string;
  anio: string;
  semestre: string | null;
  dias: string;
  sinMovimientoMeses: string;
}

export type ClaveDeReporte =
  | 'kardex'
  | 'existenciasValuadas'
  | 'semestral'
  | 'libroDeInventarios'
  | 'articulosPorVencer'
  | 'rotacion'
  | 'consumosPorDestino'
  | 'ajustesYFaltantes'
  | 'cuadreDelKardex'
  | 'recibidoSinFactura'
  | 'consumidoSinFactura'
  | 'faltantesEnConteos';

export interface DefinicionDeReporte {
  clave: ClaveDeReporte;
  /** La dirección en la API y en la pantalla: `/inventarios/reportes/<ruta>`. */
  ruta: string;
  titulo: string;
  descripcion: string;
  campos: CampoDeFiltro[];
  /** Solo se ofrece con ese módulo activo. */
  requiereModulo?: string;
}

export const DEFINICIONES_DE_REPORTES: DefinicionDeReporte[] = [
  {
    clave: 'kardex',
    ruta: 'kardex',
    titulo: 'Kardex por artículo',
    descripcion: 'Entradas, salidas y saldo de un artículo, en orden.',
    campos: ['articuloId', 'bodegaId', 'desde', 'hasta'],
  },
  {
    clave: 'existenciasValuadas',
    ruta: 'existencias-valuadas',
    titulo: 'Existencias valuadas',
    descripcion: 'Cantidad, costo y valor de lo que había en una fecha.',
    campos: ['corte', 'bodegaId', 'tipoDeInventario', 'categoriaId'],
  },
  {
    clave: 'semestral',
    ruta: 'semestral',
    titulo: 'Reporte semestral (SAT)',
    descripcion: 'El inventario al 30 de junio o al 31 de diciembre, por clase de la SAT.',
    campos: ['anio', 'semestre'],
  },
  {
    clave: 'libroDeInventarios',
    ruta: 'libro-de-inventarios',
    titulo: 'Detalle para el Libro de inventarios',
    descripcion: 'La apertura y el cierre del año, con espacio para firmas.',
    campos: ['anio'],
  },
  {
    clave: 'articulosPorVencer',
    ruta: 'articulos-por-vencer',
    titulo: 'Artículos por vencer',
    descripcion: 'Lotes vencidos o que vencen pronto, con su existencia.',
    campos: ['dias', 'bodegaId'],
  },
  {
    clave: 'rotacion',
    ruta: 'rotacion',
    titulo: 'Rotación y obsolescencia',
    descripcion: 'Cuánto se mueve cada artículo y cuáles llevan tiempo sin movimiento.',
    campos: ['bodegaId', 'desde', 'hasta', 'sinMovimientoMeses'],
  },
  {
    clave: 'consumosPorDestino',
    ruta: 'consumos-por-destino',
    titulo: 'Consumos por destino',
    descripcion: 'Lo que salió de las bodegas según para qué se usó.',
    campos: ['bodegaId', 'desde', 'hasta'],
  },
  {
    clave: 'ajustesYFaltantes',
    ruta: 'ajustes-y-faltantes',
    titulo: 'Ajustes y faltantes',
    descripcion: 'Ajustes por causa, con su soporte y si falta la factura.',
    campos: ['bodegaId', 'desde', 'hasta'],
  },
  {
    clave: 'cuadreDelKardex',
    ruta: 'cuadre-del-kardex',
    titulo: 'Cuadre del kardex',
    descripcion: 'Control técnico: las existencias contra la suma de los movimientos. Debe salir vacío.',
    campos: [],
  },
  {
    clave: 'recibidoSinFactura',
    ruta: 'recibido-sin-factura',
    titulo: 'Recibido sin factura',
    descripcion: 'Lo que había llegado y seguía sin factura en una fecha.',
    campos: ['corte'],
    requiereModulo: 'libro-de-compras',
  },
  {
    clave: 'consumidoSinFactura',
    ruta: 'consumido-sin-factura',
    titulo: 'Consumido sin factura al 31 de diciembre',
    descripcion: 'De lo que no tiene factura: cuánto ya se gastó, cuánto está en proceso y cuánto sigue en bodega.',
    campos: ['anio'],
    requiereModulo: 'libro-de-compras',
  },
  {
    clave: 'faltantesEnConteos',
    ruta: 'faltantes-en-conteos',
    titulo: 'Lo que faltó en los conteos',
    descripcion: 'Por artículo, lo vendido entre dos conteos, lo que faltó y su porcentaje.',
    campos: ['bodegaId', 'desde', 'hasta'],
  },
];

/** La definición de un reporte por su dirección (`undefined` si no existe). */
export const definicionDeReporte = (ruta: string): DefinicionDeReporte | undefined =>
  DEFINICIONES_DE_REPORTES.find((definicion) => definicion.ruta === ruta);

const dos = (numero: number): string => String(numero).padStart(2, '0');

/**
 * Los filtros con que abre cada reporte: hoy, el mes en curso y el último semestre ya terminado (de enero a junio se
 * propone el segundo del año anterior; de julio en adelante, el primero de este año).
 */
export function filtrosIniciales(hoy: Date = new Date()): FiltrosDeReporte {
  const primeraMitad = hoy.getMonth() < 6;
  return {
    articuloId: null,
    bodegaId: null,
    categoriaId: null,
    tipoDeInventario: null,
    corte: fechaDeHoy(hoy),
    desde: `${hoy.getFullYear()}-${dos(hoy.getMonth() + 1)}-01`,
    hasta: fechaDeHoy(hoy),
    anio: String(primeraMitad ? hoy.getFullYear() - 1 : hoy.getFullYear()),
    semestre: primeraMitad ? '2' : '1',
    dias: '',
    sinMovimientoMeses: '',
  };
}

type Errores = Partial<Record<CampoDeFiltro, string>>;

const enRango = (texto: string, minimo: number, maximo: number): boolean => {
  const numero = Number(texto);
  return texto.trim() !== '' && Number.isInteger(numero) && numero >= minimo && numero <= maximo;
};

type Regla = (filtros: FiltrosDeReporte, definicion: DefinicionDeReporte) => string | undefined;

/** El kardex deja las fechas vacías (todo su historial); los demás reportes de período las exigen. */
const fechaObligatoria =
  (campo: 'desde' | 'hasta', mensaje: string): Regla =>
  (filtros, definicion) =>
    definicion.clave !== 'kardex' && !filtros[campo] ? mensaje : undefined;

const sinDesorden: Regla = (filtros) =>
  filtros.desde && filtros.hasta && filtros.desde > filtros.hasta
    ? 'La fecha inicial no puede ser posterior a la final.'
    : undefined;

const numeroOpcional =
  (campo: 'dias' | 'sinMovimientoMeses', limites: [number, number], mensaje: string): Regla =>
  (filtros) =>
    filtros[campo].trim() && !enRango(filtros[campo], ...limites) ? mensaje : undefined;

/** Lo que el servidor exige de cada filtro; solo se revisan los filtros que el reporte usa. */
const REGLAS: Partial<Record<CampoDeFiltro, Regla>> = {
  articuloId: (filtros) => (filtros.articuloId ? undefined : 'Elija un artículo.'),
  corte: (filtros) => (filtros.corte ? undefined : 'Escriba la fecha de corte.'),
  desde: (filtros, definicion) =>
    fechaObligatoria('desde', 'Escriba la fecha inicial.')(filtros, definicion) ?? sinDesorden(filtros, definicion),
  hasta: fechaObligatoria('hasta', 'Escriba la fecha final.'),
  anio: (filtros) => (enRango(filtros.anio, 1900, 9999) ? undefined : 'Escriba un año de cuatro cifras.'),
  semestre: (filtros) => (filtros.semestre ? undefined : 'Elija el semestre.'),
  dias: numeroOpcional('dias', [0, 3650], 'Escriba un número de días entre 0 y 3650, o déjelo vacío.'),
  sinMovimientoMeses: numeroOpcional('sinMovimientoMeses', [1, 120], 'Escriba de 1 a 120 meses, o déjelo vacío.'),
};

/**
 * Lo que hay que corregir antes de pedir el reporte, por filtro. Solo dice lo que el servidor también exige; las
 * reglas de alcance (qué bodegas ve el usuario) las decide el servidor y su mensaje se muestra tal cual.
 */
export function erroresDeFiltros(definicion: DefinicionDeReporte, filtros: FiltrosDeReporte): Errores {
  const errores: Errores = {};
  for (const campo of definicion.campos) {
    const mensaje = REGLAS[campo]?.(filtros, definicion);
    if (mensaje) errores[campo] = mensaje;
  }
  return errores;
}

const NUMERICOS: CampoDeFiltro[] = ['anio', 'semestre', 'dias', 'sinMovimientoMeses'];

/** Los filtros del reporte tal como los pide la API: solo los suyos y sin los vacíos. */
export function consultaDe(definicion: DefinicionDeReporte, filtros: FiltrosDeReporte): Consulta {
  const consulta: Consulta = {};
  for (const campo of definicion.campos) {
    const valor = filtros[campo];
    if (valor === null || valor.trim() === '') continue;
    consulta[campo] = NUMERICOS.includes(campo) ? Number(valor) : valor;
  }
  return consulta;
}
