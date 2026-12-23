import type { SaldosAFavor } from '../../servicios/tipos-de-reportes-de-cartera';
import { avisoDeCobradoDeMas, avisosDelFiltro, detalleDeCobradoDeMas } from './avisos-de-cartera';
import {
  cifra,
  dinero,
  entero,
  fecha,
  filasDe,
  NOMBRES_DE_CLASE,
  texto,
  type TablaDeCartera,
} from './tabla-de-cartera';
import { lineaDelCorte } from './tablas-al-corte';

const NOMBRES_DE_ORIGEN = {
  anticipo: 'Anticipo',
  pago_de_mas: 'Pago de más',
  nota: 'Nota sin aplicar',
  cobrado_de_mas: 'Cobrado de más a esta fecha',
};

const COLUMNAS_A_FAVOR = [
  texto('cliente', 'Cliente'),
  texto('clase', 'Clase'),
  texto('origen', 'Origen'),
  texto('documento', 'Documento o recibo'),
  fecha('fecha', 'Fecha'),
  entero('dias', 'Días'),
  dinero('monto', 'A favor'),
];

const celdasAFavor = (fila: SaldosAFavor['filas'][number]) => ({
  cliente: fila.clienteNombre,
  clase: NOMBRES_DE_CLASE[fila.clase],
  origen: fila.porRevisar ? `${NOMBRES_DE_ORIGEN[fila.origen]} (Por revisar)` : NOMBRES_DE_ORIGEN[fila.origen],
  documento: fila.documento,
  fecha: fila.fecha,
  dias: fila.dias,
  monto: fila.monto,
});

export function tablaDeSaldosAFavor(reporte: SaldosAFavor): TablaDeCartera {
  const { filas, totales, corte, excluido, cobradoDeMas, notas } = reporte;
  return {
    lineas: [lineaDelCorte(corte), reporte.filtros],
    avisos: [
      ...avisosDelFiltro(excluido),
      ...avisoDeCobradoDeMas(cobradoDeMas),
      ...detalleDeCobradoDeMas(reporte),
      ...notas,
    ],
    totales: [
      cifra('A favor de clientes', totales.total, true),
      cifra('Formales', totales.formal),
      cifra('De control', totales.control),
    ],
    columnas: COLUMNAS_A_FAVOR,
    secciones: [{ titulo: null, filas: filasDe(filas, celdasAFavor) }],
    resumenes: [],
  };
}
