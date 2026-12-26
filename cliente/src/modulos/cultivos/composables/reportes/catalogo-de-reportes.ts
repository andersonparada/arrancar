/** Los reportes de la sección Reportes de Cultivos (`docs/modulos/diseno-cultivos.md` §13), tal como el servidor los ofrece. */

export type GrupoDeReportes = 'costos' | 'campo' | 'revision';

export interface DefinicionDeReportePantalla {
  clave: string;
  titulo: string;
  /** Una frase que dice para qué sirve, en la lista y bajo el título. */
  descripcion: string;
  grupo: GrupoDeReportes;
  /** Todo el reporte es dinero: sin ver costos el servidor no lo entrega. */
  conMontos: boolean;
}

export const TITULOS_DE_GRUPO: Record<GrupoDeReportes, string> = {
  costos: 'Costos y rentabilidad',
  campo: 'Lo hecho en el campo',
  revision: 'Para revisar',
};

type Fila = [clave: string, titulo: string, descripcion: string];

const grupo = (nombre: GrupoDeReportes, conMontos: boolean, filas: Fila[]): DefinicionDeReportePantalla[] =>
  filas.map(([clave, titulo, descripcion]) => ({ clave, titulo, descripcion, grupo: nombre, conMontos }));

export const CATALOGO_DE_REPORTES_DE_CULTIVOS: readonly DefinicionDeReportePantalla[] = [
  ...grupo('costos', true, [
    ['hoja-de-costo', 'Hoja de costo del ciclo', 'Presupuesto contra lo gastado por rubro, rendimiento y deterioro.'],
    ['rentabilidad', 'Rentabilidad por ciclo', 'Lo que se vendió de cada ciclo y de cada parcela contra su costo.'],
    ['cultivos-en-proceso', 'Cultivos en proceso al cierre', 'El costo de lo que sigue en el campo a una fecha.'],
    [
      'movimiento-de-activos-biologicos',
      'Movimiento de activos biológicos',
      'Saldo inicial, costos, cosechas y saldo final por cultivo.',
    ],
    ['deterioro-por-destino', 'Deterioro del cierre por destino', 'A dónde fue el deterioro de los ciclos cerrados.'],
    ['perdidas-con-soporte', 'Pérdidas con su soporte', 'Qué se perdió, cuánto y cuáles no tienen acta ni denuncia.'],
  ]),
  ...grupo('campo', false, [
    ['rendimientos', 'Rendimientos', 'Cuánto se cosechó por unidad de superficie, por ciclo y por parcela.'],
    ['balance-de-produccion', 'Balance de producción', 'Lo cosechado contra lo vendido, consumido y en bodega.'],
    ['registro-de-aplicaciones', 'Registro de aplicaciones', 'Qué se aplicó, dónde, con qué dosis y su carencia.'],
    ['jornales', 'Jornales', 'Jornales por ciclo, parcela, labor y trabajador.'],
    ['conciliacion-de-insumos', 'Conciliación de insumos', 'Lo aplicado en los ciclos contra lo que salió de bodega.'],
  ]),
  ...grupo('revision', false, [
    [
      'salidas-de-cosecha-sin-documento',
      'Salidas de cosecha sin documento',
      'Faltantes, retiros y otras salidas de cosecha que siguen sin factura.',
    ],
  ]),
  ...grupo('revision', true, [
    [
      'recibido-tras-el-cierre',
      'Cosechas recibidas tras el cierre',
      'Cuánto pesa cada una y cuáles pasan el umbral configurado.',
    ],
    ['jornales-sin-igss', 'Jornales sin IGSS', 'Jornales de quien no está afiliado y la cuota que se estima omitida.'],
  ]),
];

/** El único que se puede pedir de un solo ciclo. */
export const REPORTE_POR_CICLO = 'rentabilidad';

/** El reporte de esa clave; `undefined` si la dirección trae una que no existe. */
export const reporteDeLaClave = (clave: string): DefinicionDeReportePantalla | undefined =>
  CATALOGO_DE_REPORTES_DE_CULTIVOS.find((reporte) => reporte.clave === clave);

type Puede = (permiso: string) => boolean;

/** Los reportes que esta persona puede abrir: los de dinero piden ver costos. */
export const reportesVisibles = (puede: Puede): DefinicionDeReportePantalla[] =>
  puede('cultivos.reportes.ver')
    ? CATALOGO_DE_REPORTES_DE_CULTIVOS.filter((reporte) => !reporte.conMontos || puede('cultivos.costos.ver'))
    : [];

/** Exportar pide los dos permisos: nadie se lleva en Excel lo que no puede ver en pantalla. */
export const puedeExportarReportes = (puede: Puede): boolean =>
  puede('cultivos.reportes.ver') && puede('cultivos.reportes.exportar');
