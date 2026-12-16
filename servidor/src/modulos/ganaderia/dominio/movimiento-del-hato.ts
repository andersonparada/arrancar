import { categoriasDe } from './categorias.js';
import type { CorteDeCabezas, MovimientoDeCabezas, TipoDeMovimiento } from './cabezas-del-hato.js';
import { signoDe } from './cabezas-del-hato.js';
import type { Propiedad } from './datos-del-animal.js';
import type { Especie } from './especies.js';

/** Una categoría del movimiento del hato: el inicial más lo que entró menos lo que salió da el final (`diseno` §13). */
export interface FilaDeMovimiento {
  especie: Especie;
  categoria: string;
  inicial: number;
  nacimientos: number;
  compras: number;
  otrasAltas: number;
  /** Lo que entró menos lo que salió de la categoría por reclasificación (las demás categorías de la finca). */
  reclasificaciones: number;
  /** Neto de los traslados entre fincas (solo se nota al ver una finca: entre todas se anula). */
  traslados: number;
  cambiosDePropiedad: number;
  ventas: number;
  muertes: number;
  robosYExtravios: number;
  consumo: number;
  donaciones: number;
  devoluciones: number;
  /** Lo que el hato tenía de verdad al final (de `animales` y sus historiales). */
  final: number;
  /** Si el inicial más los movimientos es el final; si no, hay un dato que revisar. */
  cuadra: boolean;
}

/** Las filas de una propiedad (lo propio, lo que está en sociedad o lo de terceros), con su total. */
export interface GrupoDeMovimiento {
  propiedad: Propiedad;
  filas: FilaDeMovimiento[];
  total: Omit<FilaDeMovimiento, 'especie' | 'categoria'>;
}

export interface EntradaDelMovimiento {
  inicial: readonly CorteDeCabezas[];
  final: readonly CorteDeCabezas[];
  movimientos: readonly MovimientoDeCabezas[];
}

const ORDEN_DE_PROPIEDAD: readonly Propiedad[] = ['propio', 'en_sociedad', 'de_tercero'];

const COLUMNA_DE: Readonly<Record<string, keyof FilaDeMovimiento>> = {
  nacimiento: 'nacimientos',
  compra: 'compras',
  otra_alta: 'otrasAltas',
  venta: 'ventas',
  muerte: 'muertes',
  robo: 'robosYExtravios',
  extravio: 'robosYExtravios',
  consumo_interno: 'consumo',
  donacion: 'donaciones',
  devolucion_al_propietario: 'devoluciones',
  reclasificacion: 'reclasificaciones',
  traslado: 'traslados',
  cambio_de_propiedad: 'cambiosDePropiedad',
};

/** La columna de un tipo de movimiento: los cambios (`_entra`/`_sale`) comparten la suya. */
const columnaDe = (tipo: TipoDeMovimiento): keyof FilaDeMovimiento =>
  COLUMNA_DE[tipo.replace(/_(entra|sale)$/, '')] as keyof FilaDeMovimiento;

type Conteo = Omit<FilaDeMovimiento, 'especie' | 'categoria' | 'cuadra'>;

const conteoVacio = (): Conteo => ({
  ...{ inicial: 0, nacimientos: 0, compras: 0, otrasAltas: 0, reclasificaciones: 0, traslados: 0 },
  ...{ cambiosDePropiedad: 0, ventas: 0, muertes: 0, robosYExtravios: 0, consumo: 0, donaciones: 0 },
  ...{ devoluciones: 0, final: 0 },
});

/** Lo que el hato debería tener al final según el inicial y los movimientos. */
export function finalCalculado(conteo: Conteo): number {
  const entradas = conteo.nacimientos + conteo.compras + conteo.otrasAltas;
  const cambios = conteo.reclasificaciones + conteo.traslados + conteo.cambiosDePropiedad;
  const salidas = conteo.ventas + conteo.muertes + conteo.robosYExtravios + conteo.consumo;
  return conteo.inicial + entradas + cambios - salidas - conteo.donaciones - conteo.devoluciones;
}

const clave = (corte: { propiedad: Propiedad; especie: Especie; categoria: string }): string =>
  `${corte.propiedad}|${corte.especie}|${corte.categoria}`;

function sumar(conteos: Map<string, Conteo>, corte: Parameters<typeof clave>[0]): Conteo {
  const existente = conteos.get(clave(corte));
  if (existente) return existente;
  const nuevo = conteoVacio();
  conteos.set(clave(corte), nuevo);
  return nuevo;
}

function acumular(entrada: EntradaDelMovimiento): Map<string, Conteo> {
  const conteos = new Map<string, Conteo>();
  for (const corte of entrada.inicial) sumar(conteos, corte).inicial += corte.cabezas;
  for (const corte of entrada.final) sumar(conteos, corte).final += corte.cabezas;
  for (const movimiento of entrada.movimientos) {
    sumar(conteos, movimiento)[columnaDe(movimiento.tipo) as keyof Conteo] +=
      signoDe(movimiento.tipo) * movimiento.cabezas;
  }
  return conteos;
}

/** Las salidas se muestran como cantidades positivas: aquí se guardan restadas por `signoDe`. */
function conSalidasPositivas(conteo: Conteo): Conteo {
  const positivo = (valor: number): number => -valor;
  return {
    ...conteo,
    ventas: positivo(conteo.ventas),
    muertes: positivo(conteo.muertes),
    robosYExtravios: positivo(conteo.robosYExtravios),
    consumo: positivo(conteo.consumo),
    donaciones: positivo(conteo.donaciones),
    devoluciones: positivo(conteo.devoluciones),
  };
}

const CLAVES_DE_CONTEO = Object.keys(conteoVacio()) as (keyof Conteo)[];

function totalDe(filas: readonly FilaDeMovimiento[]): GrupoDeMovimiento['total'] {
  const total = { ...conteoVacio(), cuadra: true };
  for (const fila of filas) {
    for (const campo of CLAVES_DE_CONTEO) total[campo] += fila[campo];
    total.cuadra &&= fila.cuadra;
  }
  return total;
}

const indiceDeCategoria = (especie: Especie, categoria: string): number => categoriasDe(especie).indexOf(categoria);

const porEspecieYCategoria = (a: FilaDeMovimiento, b: FilaDeMovimiento): number =>
  a.especie.localeCompare(b.especie) ||
  indiceDeCategoria(a.especie, a.categoria) - indiceDeCategoria(b.especie, b.categoria);

/**
 * El movimiento del hato por categoría (§13): inicial + nacimientos + compras + otras altas ± reclasificaciones, traslados
 * y cambios de propiedad − ventas − muertes − robos y extravíos − consumo − donaciones − devoluciones = final. Separa
 * siempre lo propio de lo que está en sociedad y de lo de terceros (§3.10).
 */
export function armarMovimientoDelHato(entrada: EntradaDelMovimiento): GrupoDeMovimiento[] {
  const filasPorPropiedad = new Map<Propiedad, FilaDeMovimiento[]>();
  for (const [llave, conteo] of acumular(entrada)) {
    const [propiedad, especie, categoria] = llave.split('|') as [Propiedad, Especie, string];
    const fila = { especie, categoria, ...conSalidasPositivas(conteo), cuadra: true };
    fila.cuadra = finalCalculado(fila) === fila.final;
    filasPorPropiedad.set(propiedad, [...(filasPorPropiedad.get(propiedad) ?? []), fila]);
  }
  return ORDEN_DE_PROPIEDAD.filter((propiedad) => filasPorPropiedad.has(propiedad)).map((propiedad) => {
    const filas = (filasPorPropiedad.get(propiedad) ?? []).sort(porEspecieYCategoria);
    return { propiedad, filas, total: totalDe(filas) };
  });
}
