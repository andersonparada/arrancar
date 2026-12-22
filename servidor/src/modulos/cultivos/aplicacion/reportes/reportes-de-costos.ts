import type { SeccionDeReporte } from '../dto/reporte.dto.js';
import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte } from './definicion-de-reporte.js';
import { seccionDeLineasSinAsignar } from './secciones-comunes.js';

const NOTA_DEL_PERIODO =
  'Los ciclos son los que tuvieron costo dentro del período; lo gastado se mide con los cargos hasta el final del período.';

const produccion = (filas: SeccionDeReporte['filas']): SeccionDeReporte => ({
  clave: 'produccion',
  titulo: 'Producción y rendimiento',
  columnas: [
    columna('ciclo', 'Ciclo'),
    columna('cultivo', 'Cultivo'),
    columna('hectareas', 'Hectáreas sembradas', 'cantidad'),
    columna('cosechado', 'Cosechado (principal)', 'cantidad'),
    columna('rendimiento', 'Rendimiento por hectárea', 'cantidad'),
    columna('costoReal', 'Costo real', 'dinero'),
    columna('costoPorHectarea', 'Costo por hectárea', 'dinero'),
    columna('costoPorUnidad', 'Costo por unidad cosechada', 'dinero'),
    columna('deterioroPosible', 'Deterioro posible', 'dinero'),
  ],
  filas,
  notas: [
    'Deterioro posible: lo gastado más lo que falta por gastar del presupuesto, contra el valor neto de lo que se espera cosechar. Es un aviso: Cultivos no ajusta, el ajuste es una partida de Contabilidad.',
    'Los jornales pueden no incluir las prestaciones ni las cuotas de quien no está en la planilla; revise la configuración de jornales.',
  ],
});

/** Hoja de costo del ciclo: por rubro, el presupuesto contra lo real, con la producción y el rendimiento aparte. */
export const hojaDeCosto: DefinicionDeReporte = {
  clave: 'hoja-de-costo',
  titulo: 'Hoja de costo del ciclo',
  conMontos: true,
  columnas: [
    columna('ciclo', 'Ciclo'),
    columna('cultivo', 'Cultivo'),
    columna('rubro', 'Rubro'),
    columna('presupuesto', 'Presupuesto', 'dinero'),
    columna('real', 'Real', 'dinero'),
    columna('diferencia', 'Diferencia (real menos presupuesto)', 'dinero'),
  ],
  sumar: ['presupuesto', 'real', 'diferencia'],
  notas: [
    NOTA_DE_ALCANCE,
    NOTA_DEL_PERIODO,
    'La producción se mide en hectáreas; la conversión a manzanas queda pendiente.',
  ],
  async leer({ consultas }, { filtro }) {
    const [filas, deProduccion] = await Promise.all([
      consultas.hojaPorRubro(filtro),
      consultas.produccionPorCiclo(filtro),
    ]);
    return { filas, secciones: [produccion(deProduccion)] };
  },
};

/** Movimiento de activos biológicos al costo (NIIF Pymes 34.10): por cultivo y clase de ciclo. */
export const movimientoDeActivos: DefinicionDeReporte = {
  clave: 'movimiento-de-activos-biologicos',
  titulo: 'Movimiento de activos biológicos al costo',
  conMontos: true,
  columnas: [
    columna('cultivo', 'Cultivo'),
    columna('clase', 'Clase de ciclo'),
    columna('saldoInicial', 'Saldo inicial', 'dinero'),
    columna('cargos', 'Costos del período', 'dinero'),
    columna('cosechas', 'Cosechas', 'dinero'),
    columna('perdidas', 'Pérdidas', 'dinero'),
    columna('trasladosAActivos', 'Traslados a Activos fijos', 'dinero'),
    columna('otros', 'Liquidación y deterioro', 'dinero'),
    columna('saldoFinal', 'Saldo final', 'dinero'),
  ],
  sumar: ['saldoInicial', 'cargos', 'cosechas', 'perdidas', 'trasladosAActivos', 'otros', 'saldoFinal'],
  notas: [
    NOTA_DE_ALCANCE,
    'Sale del auxiliar de costos por fecha: saldo inicial + costos + cosechas + pérdidas + traslados + liquidación = saldo final. Las cosechas, las pérdidas y los traslados restan.',
  ],
  leer: async ({ consultas }, { filtro }) => ({ filas: await consultas.movimientoDeActivos(filtro) }),
};

/** Cultivos en proceso a una fecha, con lo del período que sigue sin asignar y el saldo de la bolsa de cada localidad. */
export const cultivosEnProceso: DefinicionDeReporte = {
  clave: 'cultivos-en-proceso',
  titulo: 'Cultivos en proceso al cierre',
  conMontos: true,
  columnas: [
    columna('ciclo', 'Ciclo'),
    columna('cultivo', 'Cultivo'),
    columna('localidad', 'Localidad'),
    columna('estado', 'Estado'),
    columna('parcelas', 'Parcelas', 'entero'),
    columna('hectareas', 'Hectáreas', 'cantidad'),
    columna('costoAcumulado', 'Costo acumulado', 'dinero'),
    columna('deterioroPosible', 'Deterioro posible', 'dinero'),
  ],
  sumar: ['costoAcumulado'],
  notas: [
    NOTA_DE_ALCANCE,
    'Es la producción en proceso a la fecha «hasta» (LAT art. 42 num. 3): los ciclos con saldo en el auxiliar a esa fecha.',
  ],
  async leer({ consultas }, { filtro, vista }) {
    const ofrece = { libro: vista.libro === 'permitido', bancos: vista.bancos === 'permitido' };
    const [filas, sinAsignar, bolsas] = await Promise.all([
      consultas.cultivosEnProceso(filtro),
      consultas.lineasSinAsignar(filtro, ofrece),
      consultas.bolsasDeLasLocalidades(filtro),
    ]);
    return {
      filas,
      secciones: [
        seccionDeLineasSinAsignar(sinAsignar, ofrece),
        {
          clave: 'bolsas',
          titulo: 'Bolsa de la finca',
          columnas: [columna('localidad', 'Localidad'), columna('saldo', 'Saldo de la bolsa', 'dinero')],
          filas: bolsas,
          notas: [],
        },
      ],
    };
  },
};

/** Rentabilidad por ciclo: lo vendido de los lotes del ciclo contra su costo, con lo que sigue en bodega aparte. */
export const rentabilidad: DefinicionDeReporte = {
  clave: 'rentabilidad',
  titulo: 'Rentabilidad por ciclo',
  conMontos: true,
  alcances: ['bodegas', 'cajas'],
  columnas: [
    columna('ciclo', 'Ciclo'),
    columna('cultivo', 'Cultivo'),
    columna('localidad', 'Localidad'),
    columna('ingresos', 'Ingresos realizados', 'dinero'),
    columna('costoVendido', 'Costo de lo vendido', 'dinero'),
    columna('margen', 'Margen realizado', 'dinero'),
    columna('existenciaEstimada', 'Existencia al precio de referencia (estimado)', 'dinero'),
    columna('deterioro', 'Deterioro del ciclo', 'dinero'),
  ],
  sumar: ['ingresos', 'costoVendido', 'margen', 'deterioro'],
  notas: [
    NOTA_DE_ALCANCE,
    'Ingresos: las ventas vigentes del período de lo que salió de los lotes del ciclo, sin IVA descontado de la línea; no resta las devoluciones de venta (queda pendiente). La existencia estimada no es ingreso: es lo que sigue en bodega por el precio de referencia.',
  ],
  async leer({ consultas }, { filtro, vista }) {
    const filas = await consultas.rentabilidad(filtro);
    const ofrece = { libro: vista.libro === 'permitido', bancos: vista.bancos === 'permitido' };
    const sinAsignar = await consultas.lineasSinAsignar(filtro, ofrece);
    const notas = vista.ventasActivas ? [] : ['Sin Ventas y cobros solo se muestra la rentabilidad estimada.'];
    return { filas, notas, secciones: [seccionDeLineasSinAsignar(sinAsignar, ofrece)] };
  },
};
