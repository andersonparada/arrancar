import type { BalanceDeLeche } from '../../servicios/reportes.api';
import { col, conFilas, fila, nombreDeEspecie, type SeccionDeVista, type VistaDeReporte } from './vista-de-reporte';

const COLUMNAS_DEL_RESUMEN = [
  ...[col('mes', 'Mes'), col('finca', 'Finca'), col('especie', 'Especie')],
  ...[col('producida', 'Producida (L)', 'decimal'), col('entregada', 'Entregada (L)', 'decimal')],
  ...[col('terneros', 'A terneros (L)', 'decimal'), col('consumo', 'Consumo interno (L)', 'decimal')],
  ...[col('descartada', 'Descartada (L)', 'decimal'), col('merma', 'Merma (L)', 'decimal')],
  col('mermaPorcentaje', 'Merma (%)', 'porcentaje'),
];

const COLUMNAS_DE_ENTREGAS = [
  ...[col('periodo', 'Período'), col('comprador', 'Comprador'), col('litros', 'Litros entregados', 'decimal')],
];

const COLUMNAS_DEL_CONTROL = [
  ...[col('fecha', 'Fecha', 'fecha'), col('finca', 'Finca'), col('especie', 'Especie')],
  ...[col('controlados', 'Controlados vaca por vaca (L)', 'decimal'), col('tanque', 'En el tanque (L)', 'decimal')],
  col('diferencia', 'Diferencia (L)', 'decimal'),
];

const numero = (texto: string): number => Number(texto);

type NombreDeFinca = (id: string) => string;
type Balance = BalanceDeLeche;

const seccionDelResumen = (resumen: Balance['resumen'], finca: NombreDeFinca): SeccionDeVista => ({
  titulo: 'Resumen por mes',
  columnas: COLUMNAS_DEL_RESUMEN,
  filas: resumen.map((r) =>
    fila({
      ...{ mes: r.mes, finca: finca(r.localidadId), especie: nombreDeEspecie(r.especie) },
      ...{ producida: numero(r.producida), entregada: numero(r.entregada), terneros: numero(r.aTerneros) },
      ...{ consumo: numero(r.consumoInterno), descartada: numero(r.descartada), merma: numero(r.merma) },
      mermaPorcentaje: r.mermaPorcentaje,
    }),
  ),
  vacio: 'No hay ordeños en este período.',
});

const seccionDeEntregas = (entregas: Balance['entregasPorComprador']): SeccionDeVista => ({
  titulo: 'Entregas por comprador',
  columnas: COLUMNAS_DE_ENTREGAS,
  filas: entregas.map((e) => fila({ periodo: e.periodo, comprador: e.comprador, litros: numero(e.litros) })),
});

const seccionDelControl = (control: Balance['controlContraTanque'], finca: NombreDeFinca): SeccionDeVista => ({
  titulo: 'Control por vaca contra el tanque',
  columnas: COLUMNAS_DEL_CONTROL,
  filas: control.map((c) =>
    fila({
      ...{ fecha: c.fecha, finca: finca(c.localidadId), especie: nombreDeEspecie(c.especie) },
      ...{ controlados: numero(c.litrosControlados), tanque: numero(c.litrosDelTanque) },
      diferencia: numero(c.diferencia),
    }),
  ),
});

/**
 * «Balance de leche» (§13): producida, entregada por comprador y período, terneros, consumo, descarte y merma, y el
 * control por vaca contra el tanque. El servidor da la finca por su id: `nombreDeFinca` la traduce.
 */
export function vistaDelBalanceDeLeche(datos: BalanceDeLeche, nombreDeFinca: NombreDeFinca): VistaDeReporte {
  return {
    avisos: [],
    cifras: [],
    secciones: conFilas([
      seccionDelResumen(datos.resumen, nombreDeFinca),
      seccionDeEntregas(datos.entregasPorComprador),
      seccionDelControl(datos.controlContraTanque, nombreDeFinca),
    ]),
  };
}
