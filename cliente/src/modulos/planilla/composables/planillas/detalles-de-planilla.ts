import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Planilla, Recibo } from '../../servicios/planillas.api';
import { fechasDelRecibo } from './vacaciones-en-el-recibo';
import { numeroDePlanilla } from './edicion-de-planilla';

const NOMBRES_DE_TIPO: Record<Planilla['tipo'], string> = {
  ordinaria: 'Ordinaria',
  complementaria: 'Complementaria',
  aguinaldo: 'Aguinaldo',
  bono_14: 'Bono 14',
  finiquito: 'Finiquito',
  vacaciones: 'Vacaciones',
};

/** Las de Bono 14 y aguinaldo pagan un período ya trabajado, con sus propias fechas. */
export const esDePrestacionAnual = (tipo: Planilla['tipo']): boolean => tipo === 'bono_14' || tipo === 'aguinaldo';

/** Un finiquito liquida, una de vacaciones paga goces y una prestación anual un período: ninguna lleva días trabajados. */
export const pagaDiasTrabajados = (tipo: Planilla['tipo']): boolean =>
  tipo !== 'finiquito' && tipo !== 'vacaciones' && !esDePrestacionAnual(tipo);

/** El período que paga una de Bono 14: de su primer día hasta el fin del año que empieza con él. */
export function periodoQuePaga({ periodoDePrestacion }: Pick<Planilla, 'periodoDePrestacion'>) {
  if (!periodoDePrestacion) return null;
  const [anio, mes] = periodoDePrestacion.split('-').map(Number) as [number, number];
  const fin = new Date(Date.UTC(anio + 1, mes - 1, 0)).toISOString().slice(0, 10);
  return { desde: periodoDePrestacion, hasta: fin };
}

export const nombreDelTipoDePlanilla = (tipo: Planilla['tipo']): string => NOMBRES_DE_TIPO[tipo];

const rango = ({ desde, hasta }: { desde: string; hasta: string }): string =>
  `${formatearFecha(desde)} al ${formatearFecha(hasta)}`;

/**
 * El período de una planilla de vacaciones es el de los primeros días, que puede ser uno solo: se dice el de los goces
 * de sus recibos o, sin calcular, cuándo empiezan.
 */
function periodo(planilla: Planilla, recibos: Recibo[] = []): DetalleDeRegistro {
  const queSePaga = periodoQuePaga(planilla);
  if (queSePaga) return { etiqueta: 'Período que paga', valor: rango(queSePaga) };
  if (planilla.tipo !== 'vacaciones') return { etiqueta: 'Período', valor: rango(planilla) };
  const goces = recibos.map(fechasDelRecibo).filter((goce) => goce !== null);
  if (goces.length) {
    const desde = goces.map((g) => g.desde).sort()[0]!;
    const hasta = goces
      .map((g) => g.hasta)
      .sort()
      .at(-1)!;
    return { etiqueta: 'Vacaciones', valor: rango({ desde, hasta }) };
  }
  const empiezan = planilla.desde === planilla.hasta ? formatearFecha(planilla.desde) : rango(planilla);
  return { etiqueta: 'Empiezan', valor: empiezan };
}

/** Lo que dice cada tarjeta de la lista: grupo, período, fecha de pago y, con permiso, el neto. */
export function detallesDeLaTarjeta(planilla: Planilla, nombreDelGrupo: string): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Grupo de pago', valor: nombreDelGrupo },
    periodo(planilla),
    { etiqueta: 'Pago previsto', valor: formatearFecha(planilla.fechaDePago) },
  ];
  if (planilla.totalNeto !== null) detalles.push({ etiqueta: 'Neto', valor: formatearMonto(planilla.totalNeto) });
  return detalles;
}

const detalleDeLaEntrega = (entrega: Planilla['entrega']): DetalleDeRegistro[] =>
  entrega ? [{ etiqueta: entrega.varias ? 'Última entrega' : 'Pagada el', valor: formatearFecha(entrega.fecha) }] : [];

/** Una prestación anual no lleva cuotas: su devengo es el pago y no tiene mes del IGSS que decir. */
const detallesDeFechas = (planilla: Planilla): DetalleDeRegistro[] =>
  esDePrestacionAnual(planilla.tipo)
    ? []
    : [
        { etiqueta: 'Fecha de devengo', valor: formatearFecha(planilla.fechaDeDevengo) },
        { etiqueta: 'Mes del IGSS', valor: formatearFecha(planilla.mesDeSeguridadSocial) },
      ];

/** Los datos de la ficha; lo que no ha pasado (calculada, aprobada, anulada) no se muestra. */
export function detallesDeLaFicha(
  planilla: Planilla,
  nombreDelGrupo: string,
  recibos: Recibo[] = [],
): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Planilla', valor: `${numeroDePlanilla(planilla)} · ${nombreDelTipoDePlanilla(planilla.tipo)}` },
    { etiqueta: 'Grupo de pago', valor: nombreDelGrupo },
    periodo(planilla, recibos),
    { etiqueta: 'Pago previsto', valor: formatearFecha(planilla.fechaDePago) },
    ...detalleDeLaEntrega(planilla.entrega),
    ...detallesDeFechas(planilla),
  ];
  const sucesos: [string, string | null][] = [
    ['Calculada', planilla.calculadaEn],
    ['Aprobada', planilla.aprobadaEn],
    ['Anulada', planilla.anuladaEn],
  ];
  for (const [etiqueta, cuando] of sucesos) {
    if (cuando) detalles.push({ etiqueta, valor: formatearFechaHora(cuando) });
  }
  return [...detalles, ...motivosDeLaFicha(planilla)];
}

/** Los motivos que se escribieron al aprobar o anular: quedan a la vista de quien consulte la planilla. */
function motivosDeLaFicha(planilla: Planilla): DetalleDeRegistro[] {
  const motivos: [string, string | null][] = [
    ['Motivo: salario bajo el mínimo', planilla.motivoBajoMinimo],
    ['Motivo: personas sin DPI', planilla.motivoSinDocumento],
    ['Motivo de la anulación', planilla.motivoDeAnulacion],
  ];
  return motivos
    .filter(([, texto]) => texto)
    .map(([etiqueta, texto]) => ({ etiqueta, valor: texto ?? '', largo: true }));
}
