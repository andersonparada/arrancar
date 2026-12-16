import type { GrupoDeMovimiento, MovimientoDelHato } from '../../servicios/reportes.api';
import {
  avisosDeAlcance,
  categoriaLegible,
  col,
  conFilas,
  fila,
  nombreDeEspecie,
  nombreDePropiedad,
  type ColumnaDeVista,
  type FilaDeVista,
  type VistaDeReporte,
} from './vista-de-reporte';

type Conteo = GrupoDeMovimiento['total'];

type ClaveDeConteo = Exclude<keyof Conteo, 'cuadra'>;

/** Las columnas del movimiento en el orden de la cuenta: inicial, entradas, cambios, salidas y final. */
const TITULOS_DE_CONTEO: Record<ClaveDeConteo, string> = {
  inicial: 'Inicial',
  nacimientos: 'Nacimientos',
  compras: 'Compras',
  otrasAltas: 'Otras altas',
  reclasificaciones: 'Reclasificaciones',
  traslados: 'Traslados entre fincas',
  cambiosDePropiedad: 'Cambios de propiedad',
  ventas: 'Ventas',
  muertes: 'Muertes',
  robosYExtravios: 'Robos y extravíos',
  consumo: 'Consumo',
  donaciones: 'Donaciones',
  devoluciones: 'Devoluciones',
  final: 'Final',
};
const CLAVES_DE_CONTEO = Object.keys(TITULOS_DE_CONTEO) as ClaveDeConteo[];

const SIEMPRE_VISIBLES: ReadonlySet<string> = new Set(['inicial', 'final']);

/** Una columna en cero en todo el reporte no aporta: se quita (el inicial y el final siempre quedan). */
function columnasConMovimiento(grupos: GrupoDeMovimiento[]): ColumnaDeVista[] {
  const conteos = grupos.flatMap((grupo) => [...grupo.filas, grupo.total]);
  return CLAVES_DE_CONTEO.filter(
    (clave) => SIEMPRE_VISIBLES.has(clave) || conteos.some((conteo) => conteo[clave] !== 0),
  ).map((clave) => col(clave, TITULOS_DE_CONTEO[clave], 'entero'));
}

const celdasDeConteo = (conteo: Conteo, columnas: ColumnaDeVista[]): FilaDeVista['celdas'] =>
  Object.fromEntries(columnas.map(({ clave }) => [clave, conteo[clave as ClaveDeConteo]]));

function filasDelGrupo(grupo: GrupoDeMovimiento, columnas: ColumnaDeVista[]): FilaDeVista[] {
  const filas = grupo.filas.map((f) =>
    fila(
      {
        ...celdasDeConteo(f, columnas),
        especie: nombreDeEspecie(f.especie),
        categoria: categoriaLegible(f.categoria),
        cuadra: f.cuadra,
      },
      f.cuadra ? undefined : 'alerta',
    ),
  );
  const total = { ...celdasDeConteo(grupo.total, columnas), categoria: 'Total', cuadra: grupo.total.cuadra };
  return [...filas, fila(total, 'total')];
}

/** «Movimiento del hato» (§13): por propiedad y categoría, el inicial más lo que entró menos lo que salió da el final. */
export function vistaDeMovimiento(datos: MovimientoDelHato): VistaDeReporte {
  const columnas = [
    ...[col('especie', 'Especie'), col('categoria', 'Categoría')],
    ...columnasConMovimiento(datos.grupos),
    col('cuadra', 'Cuadra', 'siNo'),
  ];
  const sinCuadrar = datos.grupos.some((grupo) => !grupo.total.cuadra);
  return {
    avisos: [
      ...avisosDeAlcance(datos.soloFincasAsignadas),
      ...(sinCuadrar
        ? ['Hay filas que no cuadran (marcadas): revise esos datos antes de dar el reporte por bueno.']
        : []),
      'Las columnas sin movimiento en el período no se muestran.',
    ],
    cifras: [],
    secciones: conFilas(
      datos.grupos.map((grupo) => ({
        titulo: nombreDePropiedad(grupo.propiedad),
        columnas,
        filas: filasDelGrupo(grupo, columnas),
      })),
    ),
  };
}
