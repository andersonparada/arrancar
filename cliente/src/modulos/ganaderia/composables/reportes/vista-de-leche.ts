import type { BalanceDeLeche } from '../../servicios/reportes.api';
import { lecheDelReporte, simboloDeLeche, type UnidadesDeReporte } from './unidades-de-reporte';
import {
  col,
  conFilas,
  fila,
  nombreDeEspecie,
  type ColumnaDeVista,
  type SeccionDeVista,
  type VistaDeReporte,
} from './vista-de-reporte';

const COLUMNAS_DEL_RESUMEN = (u: string): ColumnaDeVista[] => [
  ...[col('mes', 'Mes'), col('finca', 'Finca'), col('especie', 'Especie')],
  ...[col('producida', `Producida (${u})`, 'decimal'), col('entregada', `Entregada (${u})`, 'decimal')],
  ...[col('terneros', `A terneros (${u})`, 'decimal'), col('consumo', `Consumo interno (${u})`, 'decimal')],
  ...[col('descartada', `Descartada (${u})`, 'decimal'), col('merma', `Merma (${u})`, 'decimal')],
  col('mermaPorcentaje', 'Merma (%)', 'porcentaje'),
];

const COLUMNAS_DE_ENTREGAS = (u: string): ColumnaDeVista[] => [
  ...[col('periodo', 'Período'), col('comprador', 'Comprador'), col('litros', `Entregados (${u})`, 'decimal')],
];

const COLUMNAS_DEL_CONTROL = (u: string): ColumnaDeVista[] => [
  ...[col('fecha', 'Fecha', 'fecha'), col('finca', 'Finca'), col('especie', 'Especie')],
  ...[
    col('controlados', `Controlados vaca por vaca (${u})`, 'decimal'),
    col('tanque', `En el tanque (${u})`, 'decimal'),
  ],
  col('diferencia', `Diferencia (${u})`, 'decimal'),
];

type Balance = BalanceDeLeche;

const enUnidad = (litros: string, u: UnidadesDeReporte): number => lecheDelReporte(litros, u);

const seccionDelResumen = (resumen: Balance['resumen'], u: UnidadesDeReporte): SeccionDeVista => ({
  titulo: 'Resumen por mes',
  columnas: COLUMNAS_DEL_RESUMEN(simboloDeLeche(u)),
  filas: resumen.map((r) =>
    fila({
      ...{ mes: r.mes, finca: r.localidadNombre, especie: nombreDeEspecie(r.especie) },
      ...{
        producida: enUnidad(r.producida, u),
        entregada: enUnidad(r.entregada, u),
        terneros: enUnidad(r.aTerneros, u),
      },
      ...{ consumo: enUnidad(r.consumoInterno, u), descartada: enUnidad(r.descartada, u), merma: enUnidad(r.merma, u) },
      mermaPorcentaje: r.mermaPorcentaje,
    }),
  ),
  vacio: 'No hay ordeños en este período.',
});

const seccionDeEntregas = (entregas: Balance['entregasPorComprador'], u: UnidadesDeReporte): SeccionDeVista => ({
  titulo: 'Entregas por comprador',
  columnas: COLUMNAS_DE_ENTREGAS(simboloDeLeche(u)),
  filas: entregas.map((e) => fila({ periodo: e.periodo, comprador: e.comprador, litros: enUnidad(e.litros, u) })),
});

const seccionDelControl = (control: Balance['controlContraTanque'], u: UnidadesDeReporte): SeccionDeVista => ({
  titulo: 'Control por vaca contra el tanque',
  columnas: COLUMNAS_DEL_CONTROL(simboloDeLeche(u)),
  filas: control.map((c) =>
    fila({
      ...{ fecha: c.fecha, finca: c.localidadNombre, especie: nombreDeEspecie(c.especie) },
      ...{ controlados: enUnidad(c.litrosControlados, u), tanque: enUnidad(c.litrosDelTanque, u) },
      diferencia: enUnidad(c.diferencia, u),
    }),
  ),
});

/**
 * «Balance de leche» (§13): producida, entregada por comprador y período, terneros, consumo, descarte y merma, y el
 * control por vaca contra el tanque. El servidor da el nombre de la finca.
 */
export function vistaDelBalanceDeLeche(datos: BalanceDeLeche, unidades: UnidadesDeReporte): VistaDeReporte {
  return {
    avisos: [],
    cifras: [],
    secciones: conFilas([
      seccionDelResumen(datos.resumen, unidades),
      seccionDeEntregas(datos.entregasPorComprador, unidades),
      seccionDelControl(datos.controlContraTanque, unidades),
    ]),
  };
}
