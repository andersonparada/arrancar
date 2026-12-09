import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

type Opciones = () => Promise<OpcionDeReferencia[]>;

/** Las referencias que se eligen por nombre en el Excel del presupuesto. */
export interface OpcionesDePresupuesto {
  rubros: Opciones;
  tiposDeLabor: Opciones;
  articulos: Opciones;
}

/**
 * Las columnas del Excel del presupuesto de un ciclo (el ciclo es el de la ruta). Con cantidad y costo unitario el monto
 * se calcula; si no, se escribe.
 */
export const columnasDePresupuesto = (opciones: OpcionesDePresupuesto): Columna[] => [
  ...columnasDeReferencias(opciones),
  ...columnasDeMonto,
];

const referencia = (
  clave: string,
  titulo: string,
  extra: { requerido: boolean; campoDeNombre: string; opciones: Opciones; tambienPorCodigo?: boolean },
): Columna => ({ clave, titulo, tipo: 'referencia', ...extra });

const columnasDeReferencias = (opciones: OpcionesDePresupuesto): Columna[] => [
  referencia('rubroId', 'Rubro', { requerido: true, campoDeNombre: 'rubroNombre', opciones: opciones.rubros }),
  referencia('tipoDeLaborId', 'Tipo de labor', {
    requerido: false,
    campoDeNombre: 'tipoDeLaborNombre',
    opciones: opciones.tiposDeLabor,
  }),
  referencia('articuloId', 'Artículo', {
    requerido: false,
    campoDeNombre: 'articuloNombre',
    tambienPorCodigo: true,
    opciones: opciones.articulos,
  }),
];

const columnasDeMonto: Columna[] = [
  { clave: 'concepto', titulo: 'Concepto', requerido: true, tipo: 'texto' },
  { clave: 'mes', titulo: 'Mes (primer día)', requerido: true, tipo: 'fecha' },
  { clave: 'cantidad', titulo: 'Cantidad', requerido: false, tipo: 'decimal' },
  { clave: 'unidad', titulo: 'Unidad', requerido: false, tipo: 'texto' },
  { clave: 'costoUnitario', titulo: 'Costo unitario', requerido: false, tipo: 'decimal' },
  { clave: 'monto', titulo: 'Monto', requerido: false, tipo: 'decimal' },
];
