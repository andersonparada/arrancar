import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { FilaDeReporte } from '../dto/reporte.dto.js';
import type { CriterioDelMesDelIsr, LecturaDelIsr } from '../puertos/puertos-de-reportes.js';
import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte, type LecturaDeReporte } from './definicion-de-reporte.js';

/** Lo que solo se sabe de la empresa entera: lo pagado a la SAT y la diferencia con lo retenido. */
const SOLO_DE_LA_EMPRESA = ['pagado', 'diferencia', 'fechaDePago'];

const NOTA_PARCIAL =
  'Parcial: no use este total para declarar. Usted ve solo una parte de la empresa, así que el ISR pagado a la SAT y la diferencia no se muestran; la declaración y el pago son de toda la empresa.';

function filaDelMes(mes: FilaDeReporte): FilaDeReporte {
  const retenido = aCentavos(String(mes['retenido']));
  const pagado = mes['pagado'] === null ? 0 : aCentavos(String(mes['pagado']));
  return {
    mes: mes['mes'] ?? null,
    recibos: mes['recibos'] ?? null,
    retenido: deCentavos(retenido),
    pagado: mes['pagado'] ?? null,
    diferencia: deCentavos(retenido - pagado),
    fechaDePago: mes['fechaDePago'] ?? null,
  };
}

/** La nota, que no suma, de lo aprobado con ISR que todavía no se paga: con el criterio `pago` se ve el mes en que se pague. */
function notaDeLoSinPagar({ recibos, monto }: LecturaDelIsr['sinPagar']): string[] {
  if (recibos === 0) return [];
  const plural = recibos === 1 ? 'recibo aprobado' : 'recibos aprobados';
  return [`Hay ${recibos} ${plural} con ISR (Q${monto}) que todavía no se pagan: se verán en el mes en que se paguen.`];
}

/** Las filas del reporte, sin lo pagado a la SAT ni la diferencia si el usuario ve solo una parte de la empresa. */
export function lecturaDelIsr(lectura: LecturaDelIsr): LecturaDeReporte {
  return {
    filas: lectura.meses.map(filaDelMes),
    ...(lectura.parcial ? { sinColumnas: SOLO_DE_LA_EMPRESA } : {}),
    notas: [...(lectura.parcial ? [NOTA_PARCIAL] : []), ...notaDeLoSinPagar(lectura.sinPagar)],
  };
}

const EXPLICACION_DEL_MES: Record<CriterioDelMesDelIsr, string> = {
  pago: 'El ISR cuenta en el mes en que se pagó la planilla (fecha del pago vigente de cada recibo; los de neto cero, por la mayor entre la fecha prevista y la de aprobación). Un recibo sin pago todavía no cuenta.',
  devengo: 'El ISR cuenta en el mes en que termina el período de la planilla (el devengo).',
};

/** El ISR retenido de cada mes para la declaración, con el mismo criterio de la declaración, y su pago a la SAT. */
export const isrRetenidoPorMes: DefinicionDeReporte = {
  clave: 'isr-retenido-por-mes',
  titulo: 'ISR retenido por mes',
  conMontos: true,
  columnas: [
    columna('mes', 'Mes', 'fecha'),
    columna('recibos', 'Recibos con retención', 'entero'),
    columna('retenido', 'ISR retenido', 'dinero'),
    columna('pagado', 'ISR pagado a la SAT', 'dinero'),
    columna('diferencia', 'Diferencia', 'dinero'),
    columna('fechaDePago', 'Fecha del pago', 'fecha'),
  ],
  sumar: ['retenido', 'pagado', 'diferencia'],
  notas: [
    NOTA_DE_ALCANCE,
    'El mes se cuenta como lo decide la empresa en planilla.isr.mes_de_retencion, igual que la declaración y el pago a la SAT.',
  ],
  leer: async (fuentes, operador, filtro) => {
    const criterio = await fuentes.politicaDelIsr.criterio(operador);
    const lectura = lecturaDelIsr(await fuentes.consultas.isrRetenidoPorMes(filtro, criterio));
    return { ...lectura, notas: [EXPLICACION_DEL_MES[criterio], ...(lectura.notas ?? [])] };
  },
};
