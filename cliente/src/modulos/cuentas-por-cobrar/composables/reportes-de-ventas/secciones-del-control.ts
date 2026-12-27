import type { ControlDelGuardado, SalidaDelReporte } from '../../servicios/reportes-de-ventas.api';
import { NOMBRES_DE_AJUSTE, NOMBRES_DE_DESTINO } from '../../textos-de-dinero-guardado';
import { dinero, entero, fecha, filasDe, texto } from '../reportes-de-cartera/tabla-de-cartera';
import { seccionDe } from './vista-de-reporte';

const ANOTADOS: Record<ControlDelGuardado['anotadoDespuesDeUnAjuste'][number]['tipo'], string> = {
  recibo: 'Cobro',
  venta: 'Venta de contado',
  deposito: 'Depósito atrasado',
  deposito_anulado: 'Depósito anulado',
  deposito_corregido: 'Depósito corregido',
  devolucion: 'Devolución de mercadería',
};

const COLUMNAS_DE_SALIDAS = [
  fecha('fecha', 'Fecha'),
  texto('numero', 'Salida'),
  texto('destino', 'Destino'),
  texto('entregadoA', 'A quién se le dio'),
  texto('detalle', 'Detalle'),
  texto('motivo', 'Motivo'),
  texto('registradaPor', 'Anotó'),
  dinero('monto', 'Monto'),
  texto('estado', 'Estado'),
];

function detalleDe({ concepto, numeroDeComprobante, banco, cuenta, boleta }: SalidaDelReporte): string {
  if (banco) return `${banco}, cuenta ${cuenta}, boleta ${boleta}`;
  return [concepto, numeroDeComprobante].filter(Boolean).join(' · ');
}

const filasDeSalidas = (salidas: SalidaDelReporte[]) =>
  filasDe(salidas, (salida) => ({
    fecha: salida.fecha,
    numero: salida.numero,
    destino: NOMBRES_DE_DESTINO[salida.destino],
    entregadoA: salida.entregadoA,
    detalle: detalleDe(salida),
    motivo: salida.motivo,
    registradaPor: salida.registradaPor,
    monto: salida.monto,
    estado: salida.fechaDeAnulacion ? `Anulada: ${salida.motivoDeAnulacion}` : 'Vigente',
  }));

/** Por qué el total no es la suma de las listas de abajo. */
const NOTAS_DEL_TOTAL = [
  'Suma las salidas del período que seguían vigentes a su fecha final, también las del banco.',
  'No resta las salidas de meses anteriores anuladas en este período; esas salen en la lista con su anulación.',
];

const porDestino = ({ salidasPorDestino }: ControlDelGuardado) => ({
  ...seccionDe(
    'Salidas por destino',
    [texto('destino', 'Destino'), entero('cantidad', 'Salidas'), dinero('total', 'Total')],
    filasDe(salidasPorDestino, (fila) => ({ ...fila, destino: NOMBRES_DE_DESTINO[fila.destino] })),
  ),
  notas: NOTAS_DEL_TOTAL,
});

const salidas = ({ salidas: otras, porComprobar, ...resto }: ControlDelGuardado) => [
  porDestino({ salidas: otras, porComprobar, ...resto }),
  seccionDe('Salidas de dinero', COLUMNAS_DE_SALIDAS, filasDeSalidas(otras)),
  seccionDe('Por comprobar con el estado de cuenta', COLUMNAS_DE_SALIDAS, filasDeSalidas(porComprobar)),
];

const conteos = ({ conteos: hechos }: ControlDelGuardado) =>
  seccionDe(
    'Conteos',
    [
      fecha('fecha', 'Fecha'),
      texto('hora', 'Hora'),
      texto('conto', 'Contó'),
      texto('anoto', 'Anotó'),
      dinero('contado', 'Contado'),
      dinero('esperado', 'Debía haber'),
      dinero('diferencia', 'Diferencia'),
    ],
    filasDe(hechos, (c) => ({ ...c, conto: c.contadoPor ?? c.registradoPor, anoto: c.registradoPor })),
  );

const ajustes = ({ ajustes: hechos }: ControlDelGuardado) =>
  seccionDe(
    'Ajustes de conteos',
    [
      fecha('fecha', 'Fecha del conteo'),
      texto('tipo', 'Qué'),
      texto('motivo', 'Motivo'),
      texto('registradoPor', 'Ajustó'),
      texto('sola', 'Contó y ajustó la misma persona'),
      dinero('monto', 'Monto'),
      fecha('fechaDeAnulacion', 'Anulado'),
      texto('anuladoPor', 'Anuló'),
      texto('motivoDeAnulacion', 'Motivo de la anulación'),
    ],
    filasDe(hechos, (a) => ({
      ...{ fecha: a.fecha, motivo: a.motivo, registradoPor: a.registradoPor, monto: a.monto },
      tipo: NOMBRES_DE_AJUSTE[a.tipo],
      sola: a.hechoPorUnaSolaPersona ? 'Sí' : 'No',
      fechaDeAnulacion: a.fechaDeAnulacion,
      anuladoPor: a.anuladoPor,
      motivoDeAnulacion: a.motivoDeAnulacion,
    })),
  );

const despues = ({ anotadoDespuesDeUnAjuste }: ControlDelGuardado) =>
  seccionDe(
    'Anotado después de un ajuste',
    [
      fecha('fecha', 'Fecha'),
      texto('tipo', 'Qué'),
      texto('documento', 'Documento'),
      dinero('monto', 'Monto'),
      fecha('fechaDelAjuste', 'Fecha del ajuste'),
      texto('tipoDeAjuste', 'Ajuste'),
    ],
    filasDe(anotadoDespuesDeUnAjuste, (fila) => ({
      ...fila,
      tipo: ANOTADOS[fila.tipo],
      tipoDeAjuste: NOMBRES_DE_AJUSTE[fila.tipoDeAjuste],
    })),
  );

/** Las salidas, los conteos y sus ajustes; una sección sin filas no sale. */
export const seccionesDelControl = (reporte: ControlDelGuardado) =>
  [...salidas(reporte), conteos(reporte), ajustes(reporte), despues(reporte)].filter(({ tabla }) =>
    tabla.secciones.some(({ filas }) => filas.length > 0),
  );
