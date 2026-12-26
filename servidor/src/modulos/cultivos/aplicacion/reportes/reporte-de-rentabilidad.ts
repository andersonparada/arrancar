import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { deCentavosConMiles } from '../../../core/compartido/dominio/centavos.js';
import type { FiltroDeReporte, VistaDeReporte } from '../dto/reporte.dto.js';
import type { ConsultasDeReportes, FiltroDeRentabilidad } from '../puertos/reportes.js';
import { avisoDePorDescargar } from './aviso-de-por-descargar.js';
import {
  columna,
  NOTA_DE_ALCANCE,
  type DefinicionDeReporte,
  type FuentesDeReporte,
  type PedidoDeLectura,
} from './definicion-de-reporte.js';
import { lineasQueSeOfrecen, seccionesDeLineasSinAsignar } from './secciones-comunes.js';
import { leyendaDeBodegas, sinAjustesParciales } from './cifras-por-bodega.js';
import { seccionPorParcela } from './seccion-por-parcela.js';
import { notasDeVariacion } from './notas-de-variacion.js';
import { columnasSegunVentas, ventasDelReporte } from './ventas-de-la-rentabilidad.js';

/** Sin el alcance total de bodegas, la existencia estimada no puede contar lo que va de una a otra. */
const sinTransito = (vista: VistaDeReporte): string[] =>
  vista.veTodasLasBodegas ? [] : ['No incluye lo que viaja entre bodegas.'];

const NOTA_DEL_DETERIORO =
  'Deterioro es el costo que el precio de venta no alcanza a cubrir. No es producto dañado ni merma.';

/** Las cifras que dependen de cómo se repartió el cierre entre las salidas. */
const CON_EL_AJUSTE = ['ajusteVendido', 'deterioroVendido', 'margen', 'ajusteOtras', 'deterioroOtros'];

const COLUMNAS_POR_CICLO = [
  columna('ciclo', 'Ciclo'),
  columna('cultivo', 'Cultivo'),
  columna('localidad', 'Localidad'),
  columna('ingresos', 'Ingresos realizados', 'dinero'),
  columna('costoVendido', 'Costo de lo vendido', 'dinero'),
  columna('ajusteVendido', 'Ajuste del cierre sobre lo vendido', 'dinero'),
  columna('deterioroVendido', 'Deterioro de lo vendido', 'dinero'),
  columna('margen', 'Margen realizado', 'dinero'),
  columna('existenciaEstimada', 'Existencia al precio de referencia, sin IVA (estimado)', 'dinero'),
  columna('ajusteOtras', 'Ajuste del cierre en otras salidas', 'dinero'),
  columna('deterioroOtros', 'Deterioro de lo no vendido', 'dinero'),
  columna('marca', 'Observación'),
];

/** Si hay algo vendido de las cosechas; solo hace falta preguntarlo con Ventas y cobros apagado. */
const hayVentas = (consultas: ConsultasDeReportes, vista: VistaDeReporte): Promise<boolean> =>
  vista.ventas === 'modulo_apagado' ? consultas.hayVentasDeLotes() : Promise.resolve(false);

/** Cómo salen las ventas y sus notas, con el aviso de lo que todavía está por descargar. */
async function ventasDelPeriodo(consultas: ConsultasDeReportes, filtro: FiltroDeReporte, vista: VistaDeReporte) {
  const ventas = ventasDelReporte(vista, await hayVentas(consultas, vista));
  const pendientes = vista.ventas === 'permitido' ? await consultas.ventasPorDescargar(filtro) : null;
  return { ventas, notasDeVentas: [...ventas.notas, ...avisoDePorDescargar(pendientes)] };
}

export const NOTA_SIN_LA_MANO_DE_OBRA_DEL_DIA =
  'Falta sumar la mano de obra de los días cuya planilla no se ha aprobado.';

/** Con `null` (no puede ver los montos de Planilla) se dice que falta repartirla, sin la cifra. */
export function notasDeCuotaMinima(centavos: number | null): string[] {
  if (centavos === 0) return [];
  if (centavos === null) return ['Falta repartir la cuota mínima del IGSS entre las siembras.'];
  return [`Cuota mínima del IGSS sin repartir: Q${deCentavosConMiles(centavos)}.`];
}

/** Las ventas y sus notas; delante, si falta sumar mano de obra del período o de antes (§10.3). */
async function ventasYNotas(
  { consultas, manoDeObra }: FuentesDeReporte,
  { operador, filtro, vista }: { operador: Operador; filtro: FiltroDeRentabilidad; vista: VistaDeReporte },
) {
  const { ventas, notasDeVentas } = await ventasDelPeriodo(consultas, filtro, vista);
  const falta = await manoDeObra.faltaPorSumar(operador, await consultas.laboresDelDia(filtro));
  const sinRepartir = manoDeObra.cuotaMinimaSinRepartir ? await manoDeObra.cuotaMinimaSinRepartir(operador, filtro) : 0;
  const variacion = await consultas.manoDeObraEnVariacion(filtro);
  const notas = [
    ...(falta ? [NOTA_SIN_LA_MANO_DE_OBRA_DEL_DIA] : []),
    ...notasDeCuotaMinima(sinRepartir),
    ...notasDeVariacion(variacion, ventas.seMuestran),
    ...notasDeVentas,
  ];
  return { ventas, notas };
}

export const NOTA_CON_FILTRO_DE_CICLO = 'Quite el filtro de ciclo para ver lo que sigue sin asignar.';

/** Lo del período sin cargar a un ciclo no es de ninguno: con el filtro, en su lugar va la nota. */
async function loSinAsignar({ consultas }: FuentesDeReporte, { filtro, vista }: PedidoDeLectura) {
  if (filtro.cicloId !== undefined) {
    const ofrece = seccionesDeLineasSinAsignar([], vista).length > 0;
    return { secciones: [], notas: ofrece ? [NOTA_CON_FILTRO_DE_CICLO] : [] };
  }
  const filas = await consultas.lineasSinAsignar(filtro, lineasQueSeOfrecen(vista));
  return { secciones: seccionesDeLineasSinAsignar(filas, vista), notas: [] };
}

/** Rentabilidad por ciclo: lo vendido de los lotes del ciclo contra su costo, con lo que sigue en bodega aparte. */
export const rentabilidad: DefinicionDeReporte = {
  clave: 'rentabilidad',
  titulo: 'Rentabilidad por ciclo',
  conMontos: true,
  alcances: ['bodegas', 'cajas'],
  admiteCiclo: true,
  columnas: COLUMNAS_POR_CICLO,
  sumar: ['ingresos', 'costoVendido', 'ajusteVendido', 'deterioroVendido', 'margen', 'ajusteOtras', 'deterioroOtros'],
  notas: [
    NOTA_DE_ALCANCE,
    'La existencia estimada no es ingreso: es lo que sigue en bodega o en camino entre bodegas por el precio de referencia, que no lleva IVA.',
    'No salen los ciclos cerrados antes del período que no tuvieron movimiento en él ni tienen existencia.',
    NOTA_DEL_DETERIORO,
  ],
  async leer(fuentes, { operador, filtro, vista }) {
    const { consultas, parametros } = fuentes;
    const unidad = await parametros.unidadDeSuperficie(operador);
    const tasaDeIva = await parametros.tasaDeIva(operador);
    const pedido = { ...filtro, unidad, tasaDeIva, incluyeTransito: vista.veTodasLasBodegas };
    const filas = await consultas.rentabilidad(pedido);
    const porParcela = await consultas.rentabilidadPorParcela(pedido);
    const sinAsignar = await loSinAsignar(fuentes, { operador, filtro, vista });
    const { ventas, notas } = await ventasYNotas(fuentes, { operador, filtro: pedido, vista });
    const delCiclo = sinAjustesParciales(filas, CON_EL_AJUSTE, vista);
    return {
      columnas: columnasSegunVentas(COLUMNAS_POR_CICLO, ventas),
      filas: delCiclo.filas,
      sinTotal: delCiclo.vaciadas,
      notas: [...notas, ...sinTransito(vista), ...leyendaDeBodegas(vista), ...delCiclo.leyenda, ...sinAsignar.notas],
      secciones: [
        seccionPorParcela(porParcela, {
          ...{ unidad, vista, ventas },
          pideLaParcela: await parametros.pideLaParcela(operador),
        }),
        ...sinAsignar.secciones,
      ],
    };
  },
};
