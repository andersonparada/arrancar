import type { BajaDelReporte, BajasConSoporte, RetirosVigentes } from '../../servicios/reportes.api';
import { NOMBRES_DE_CAUSA, NOMBRES_DE_SOPORTE, NOMBRES_DE_TIPO_DE_BAJA } from '../salidas/textos-de-salidas';
import {
  avisosDeAlcance,
  col,
  conFilas,
  enteroTexto,
  fila,
  type FilaDeVista,
  type VistaDeReporte,
} from './vista-de-reporte';

const COLUMNAS_DE_BAJAS = [
  ...[col('fecha', 'Fecha', 'fecha'), col('tipo', 'Tipo'), col('causa', 'Causa'), col('animal', 'Arete')],
  ...[col('cabezas', 'Cabezas', 'entero'), col('soporte', 'Soporte'), col('iva', 'Posible IVA por faltante', 'siNo')],
  ...[col('retiro', 'Retiro forzado', 'siNo'), col('observaciones', 'Observaciones')],
];

const filaDeBaja = (b: BajaDelReporte): FilaDeVista =>
  fila(
    {
      ...{ fecha: b.fecha, tipo: NOMBRES_DE_TIPO_DE_BAJA[b.tipo], causa: b.causa ? NOMBRES_DE_CAUSA[b.causa] : '' },
      ...{ animal: b.animalArete ?? (b.animalId ? 'Sin arete' : 'Por lote'), cabezas: b.cabezas },
      ...{ soporte: NOMBRES_DE_SOPORTE[b.soporte], iva: b.posibleIvaPorFaltante, retiro: b.retiroForzado },
      observaciones: b.observaciones,
    },
    b.soporte === 'debil' || b.soporte === 'sin_soporte' ? 'alerta' : undefined,
  );

/** «Bajas con su soporte» (§13): muertes, robos y demás salidas con su causa y lo que las respalda. */
export function vistaDeBajas(datos: BajasConSoporte): VistaDeReporte {
  const hayIva = datos.bajas.some((b) => b.posibleIvaPorFaltante);
  const seccion = {
    titulo: null,
    columnas: hayIva ? COLUMNAS_DE_BAJAS : COLUMNAS_DE_BAJAS.filter((c) => c.clave !== 'iva'),
    filas: datos.bajas.map(filaDeBaja),
    vacio: 'No hubo bajas en este período.',
  };
  return {
    avisos: [
      ...avisosDeAlcance(datos.soloFincasAsignadas),
      ...(hayIva
        ? [
            'Las bajas marcadas con posible IVA por faltante conviene revisarlas con su contador (Ley del IVA, art. 3 num. 7).',
          ]
        : []),
    ],
    cifras: [
      { etiqueta: 'Bajas', valor: enteroTexto(datos.bajas.length) },
      { etiqueta: 'Sin soporte suficiente', valor: enteroTexto(datos.sinSoporteSuficiente), destacada: true },
    ],
    secciones: conFilas([seccion]),
  };
}

const COLUMNAS_DE_RETIROS = [
  ...[col('arete', 'Arete'), col('leche', 'Retiro de leche hasta', 'fecha')],
  col('carne', 'Retiro de carne hasta', 'fecha'),
];

/** «Retiros vigentes» (§13): los animales en retiro de leche o de carne y hasta cuándo. */
export function vistaDeRetiros(datos: RetirosVigentes): VistaDeReporte {
  return {
    avisos: avisosDeAlcance(datos.soloFincasAsignadas),
    cifras: [{ etiqueta: 'Animales en retiro', valor: enteroTexto(datos.animales.length), destacada: true }],
    secciones: conFilas([
      {
        titulo: null,
        columnas: COLUMNAS_DE_RETIROS,
        filas: datos.animales.map((a) =>
          fila({ arete: a.arete ?? 'Sin arete', leche: a.retiroDeLecheHasta, carne: a.retiroDeCarneHasta }),
        ),
        vacio: 'Ningún animal está en retiro en esa fecha.',
      },
    ]),
  };
}
