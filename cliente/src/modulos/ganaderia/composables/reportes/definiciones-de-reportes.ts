/** Los filtros que puede tener un reporte; cada reporte usa solo algunos. */
export type CampoDeFiltro =
  | 'desde'
  | 'hasta'
  | 'fecha'
  | 'localidadId'
  | 'especie'
  | 'propietario'
  | 'loteId'
  | 'categoria'
  | 'terceroId'
  | 'sinGuia'
  | 'tipo'
  | 'conteoId'
  | 'compradorId'
  | 'periodo';

/** Todo se escribe como texto (o `null` en los selectores); `consultaDe` lo convierte para el servidor. */
export type FiltrosDeReporte = Record<CampoDeFiltro, string | null>;

export type ClaveDeReporte =
  | 'movimientoDelHato'
  | 'existencias'
  | 'conteo'
  | 'mortalidad'
  | 'cargaAnimal'
  | 'ganadoAjeno'
  | 'gananciaDePeso'
  | 'indicadores'
  | 'guias'
  | 'comprasYVentas'
  | 'bajas'
  | 'retiros'
  | 'balanceDeLeche';

export interface DefinicionDeReporte {
  clave: ClaveDeReporte;
  /** La dirección en la API y en la pantalla: `/ganaderia/reportes/<ruta>`. */
  ruta: string;
  titulo: string;
  descripcion: string;
  campos: CampoDeFiltro[];
}

const POR_PERIODO: CampoDeFiltro[] = ['desde', 'hasta'];

export const DEFINICIONES_DE_REPORTES: DefinicionDeReporte[] = [
  {
    clave: 'movimientoDelHato',
    ruta: 'movimiento-del-hato',
    titulo: 'Movimiento del hato',
    descripcion: 'Por categoría: lo que había, lo que entró, lo que salió y lo que hay.',
    campos: [...POR_PERIODO, 'localidadId', 'especie'],
  },
  {
    clave: 'existencias',
    ruta: 'existencias',
    titulo: 'Existencias de ganado',
    descripcion: 'Las cabezas a una fecha, por finca, categoría y propósito (30 de junio y 31 de diciembre).',
    campos: ['fecha', 'localidadId', 'especie'],
  },
  {
    clave: 'conteo',
    ruta: 'conteo-contra-el-sistema',
    titulo: 'Conteo contra el sistema',
    descripcion: 'Lo que se contó en un conteo cerrado contra lo que el sistema tenía ese día.',
    campos: ['conteoId', 'especie'],
  },
  {
    clave: 'mortalidad',
    ruta: 'mortalidad',
    titulo: 'Mortalidad',
    descripcion: 'Muertes por categoría y causa, y su porcentaje sobre el promedio de cabezas.',
    campos: [...POR_PERIODO, 'localidadId', 'especie'],
  },
  {
    clave: 'cargaAnimal',
    ruta: 'carga-animal',
    titulo: 'Carga animal',
    descripcion: 'Unidades animal por hectárea de cada potrero y de cada finca a una fecha.',
    campos: ['fecha', 'localidadId', 'especie'],
  },
  {
    clave: 'ganadoAjeno',
    ruta: 'ganado-ajeno',
    titulo: 'Ganado ajeno en la finca',
    descripcion: 'Cabezas-día y cabezas-mes por propietario, para cobrar el pastaje.',
    campos: [...POR_PERIODO, 'localidadId', 'propietario'],
  },
  {
    clave: 'gananciaDePeso',
    ruta: 'ganancia-de-peso',
    titulo: 'Ganancia de peso',
    descripcion: 'Lo que ganó cada animal y el avance de los lotes contra su plan de levante.',
    campos: [...POR_PERIODO, 'loteId', 'categoria'],
  },
  {
    clave: 'indicadores',
    ruta: 'indicadores-reproductivos',
    titulo: 'Indicadores reproductivos',
    descripcion: 'Natalidad, intervalo entre partos, días abiertos, servicios por concepción y abortos.',
    campos: [...POR_PERIODO, 'localidadId'],
  },
  {
    clave: 'guias',
    ruta: 'guias-de-movilizacion',
    titulo: 'Guías de movilización',
    descripcion: 'Compras, ventas y traslados entre fincas, con y sin guía.',
    campos: [...POR_PERIODO, 'localidadId', 'sinGuia'],
  },
  {
    clave: 'comprasYVentas',
    ruta: 'compras-y-ventas',
    titulo: 'Compras y ventas de ganado',
    descripcion: 'Con y sin documento fiscal ligado.',
    campos: [...POR_PERIODO, 'localidadId', 'terceroId'],
  },
  {
    clave: 'bajas',
    ruta: 'bajas-con-soporte',
    titulo: 'Bajas con su soporte',
    descripcion: 'Muertes, robos y demás salidas, con su causa y lo que las respalda.',
    campos: [...POR_PERIODO, 'localidadId', 'tipo'],
  },
  {
    clave: 'retiros',
    ruta: 'retiros-vigentes',
    titulo: 'Retiros vigentes',
    descripcion: 'Animales en retiro de leche o de carne y hasta cuándo.',
    campos: ['fecha', 'localidadId'],
  },
  {
    clave: 'balanceDeLeche',
    ruta: 'balance-de-leche',
    titulo: 'Balance de leche',
    descripcion: 'Producida, entregada por comprador, terneros, consumo, descarte y merma.',
    campos: [...POR_PERIODO, 'localidadId', 'especie', 'compradorId', 'periodo'],
  },
];

/** La definición de un reporte por su dirección (`undefined` si no existe). */
export const definicionDeReporte = (ruta: string): DefinicionDeReporte | undefined =>
  DEFINICIONES_DE_REPORTES.find((definicion) => definicion.ruta === ruta);
