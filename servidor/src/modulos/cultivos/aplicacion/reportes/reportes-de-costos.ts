import type { UnidadDeReporte } from '../../dominio/unidad-de-reporte.js';
import type { FilaDeReporte, VistaDeReporte } from '../dto/reporte.dto.js';
import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte } from './definicion-de-reporte.js';
import { leyendaDeBodegas, sinRazonesParciales } from './cifras-por-bodega.js';
import { conDeterioro } from './deterioro-del-reporte.js';
import type { SeccionLeida } from './lectura-de-reporte.js';
import { seccionDeLineasSinAsignar } from './secciones-comunes.js';
import { columnasConUnidad } from './superficie-de-reporte.js';

const NOTA_DEL_PERIODO =
  'Los ciclos son los que tuvieron costo dentro del período; lo gastado se mide con los cargos hasta el final del período.';

const COLUMNAS_DE_PRODUCCION = [
  columna('ciclo', 'Ciclo'),
  columna('cultivo', 'Cultivo'),
  columna('superficie', 'Superficie sembrada', 'cantidad'),
  columna('hectareas', 'Hectáreas sembradas', 'cantidad'),
  columna('cosechado', 'Cosechado (principal)', 'cantidad'),
  columna('unidadDeCosecha', 'Unidad de la cosecha'),
  columna('rendimiento', 'Rendimiento', 'cantidad'),
  columna('costoReal', 'Costo real', 'dinero'),
  columna('costoPorSuperficie', 'Costo por unidad de superficie', 'dinero'),
  columna('costoPorUnidad', 'Costo por unidad cosechada', 'dinero'),
  columna('deterioroPosible', 'Deterioro posible', 'dinero'),
  columna('deterioroDelCierre', 'Deterioro del cierre', 'dinero'),
];

const produccion = (filas: FilaDeReporte[], unidad: UnidadDeReporte, notas: string[]): SeccionLeida => ({
  clave: 'produccion',
  titulo: 'Producción y rendimiento',
  columnas: columnasConUnidad(COLUMNAS_DE_PRODUCCION, unidad),
  filas,
  notas: [
    ...notas,
    'Los jornales pueden no incluir las prestaciones ni las cuotas de quien no está en la planilla; revise la configuración de jornales.',
  ],
});

/** Hoja de costo del ciclo: por rubro, el presupuesto contra lo real, con la producción y el rendimiento aparte. */
export const hojaDeCosto: DefinicionDeReporte = {
  clave: 'hoja-de-costo',
  titulo: 'Hoja de costo del ciclo',
  conMontos: true,
  alcances: ['bodegas'],
  columnas: [
    columna('ciclo', 'Ciclo'),
    columna('cultivo', 'Cultivo'),
    columna('rubro', 'Rubro'),
    columna('presupuesto', 'Presupuesto', 'dinero'),
    columna('real', 'Real', 'dinero'),
    columna('diferencia', 'Diferencia (real menos presupuesto)', 'dinero'),
  ],
  sumar: ['presupuesto', 'real', 'diferencia'],
  notas: [NOTA_DE_ALCANCE, NOTA_DEL_PERIODO],
  async leer({ consultas, parametros }, { operador, filtro, vista }) {
    const unidad = await parametros.unidadDeSuperficie(operador);
    const avisar = await parametros.avisarProduccionTrasPerdida(operador);
    const [filas, deProduccion] = await Promise.all([
      consultas.hojaPorRubro(filtro),
      consultas.produccionPorCiclo({ ...filtro, unidad }),
    ]);
    const { filas: conDeterioroPosible, notas } = conDeterioro(deProduccion, avisar);
    const sinRazones = sinRazonesParciales(conDeterioroPosible, ['costoPorUnidad', 'rendimiento'], vista);
    return {
      filas,
      secciones: [produccion(sinRazones, unidad, [...notas, ...leyendaDeBodegas(vista)])],
      notas: [`Superficie, costo y rendimiento por ${unidad.nombre} (la unidad que la empresa usa en Parcelas).`],
    };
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

/** Lo que «Cultivos en proceso» ofrece del Libro de compras y de Bancos según lo que el usuario ve. */
const ofrecido = (vista: VistaDeReporte) => ({
  libro: vista.libro === 'permitido',
  bancos: vista.bancos === 'permitido',
});

const COLUMNAS_EN_PROCESO = [
  columna('ciclo', 'Ciclo'),
  columna('cultivo', 'Cultivo'),
  columna('localidad', 'Localidad'),
  columna('estado', 'Estado'),
  columna('parcelas', 'Parcelas', 'entero'),
  columna('superficie', 'Superficie sembrada', 'cantidad'),
  columna('hectareas', 'Hectáreas', 'cantidad'),
  columna('costoAcumulado', 'Costo acumulado', 'dinero'),
  columna('deterioroPosible', 'Deterioro posible', 'dinero'),
];

const SECCION_DE_BOLSAS = (filas: FilaDeReporte[]): SeccionLeida => ({
  clave: 'bolsas',
  titulo: 'Bolsa de la finca',
  columnas: [columna('localidad', 'Localidad'), columna('saldo', 'Saldo de la bolsa', 'dinero')],
  filas,
  notas: [],
});

/** Los ciclos abiertos con cosecha vendida: siempre se muestra, tenga o no Contabilidad (§3.6, respuesta del 2026-12-21). */
const seccionDeCiclosAbiertos = (filas: FilaDeReporte[]): SeccionLeida => ({
  clave: 'ciclos-abiertos-con-cosecha-vendida',
  titulo: 'Ciclos abiertos con cosecha vendida',
  columnas: [
    columna('ciclo', 'Ciclo'),
    columna('parcelas', 'Parcelas', 'entero'),
    columna('ultimaCosecha', 'Última cosecha', 'fecha'),
    columna('vendido', 'Vendido en el período', 'cantidad'),
    columna('costoProvisional', 'Costo provisional de lo vendido', 'dinero'),
    columna('aviso', 'Aviso'),
  ],
  filas,
  notas: [
    'Ciclos sin cerrar a la fecha «hasta» con ventas de sus lotes en el período. Cerrarlos antes de fin de año deja el costo definitivo en este ejercicio; si no, la diferencia del cierre cae en el siguiente.',
  ],
});

/** Cultivos en proceso a una fecha, con lo del período que sigue sin asignar y el saldo de la bolsa de cada localidad. */
export const cultivosEnProceso: DefinicionDeReporte = {
  clave: 'cultivos-en-proceso',
  titulo: 'Cultivos en proceso al cierre',
  conMontos: true,
  alcances: ['bodegas'],
  columnas: COLUMNAS_EN_PROCESO,
  sumar: ['costoAcumulado'],
  notas: [
    NOTA_DE_ALCANCE,
    'Es la producción en proceso a la fecha «hasta»: los ciclos con saldo en el auxiliar a esa fecha.',
  ],
  async leer({ consultas, parametros }, { operador, filtro, vista }) {
    const unidad = await parametros.unidadDeSuperficie(operador);
    const ofrece = ofrecido(vista);
    const avisar = await parametros.avisarProduccionTrasPerdida(operador);
    const [filas, sinAsignar, bolsas, abiertos] = await Promise.all([
      consultas.cultivosEnProceso({ ...filtro, unidad }),
      consultas.lineasSinAsignar(filtro, ofrece),
      consultas.bolsasDeLasLocalidades(filtro),
      consultas.ciclosAbiertosConCosechaVendida(filtro),
    ]);
    const { filas: conDeterioroPosible, notas } = conDeterioro(filas, avisar);
    return {
      filas: conDeterioroPosible,
      columnas: columnasConUnidad(COLUMNAS_EN_PROCESO, unidad),
      notas,
      secciones: [
        seccionDeLineasSinAsignar(sinAsignar, ofrece),
        SECCION_DE_BOLSAS(bolsas),
        seccionDeCiclosAbiertos(abiertos),
      ],
    };
  },
};
