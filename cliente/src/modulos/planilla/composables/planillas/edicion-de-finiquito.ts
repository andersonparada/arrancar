import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  ComputoDeFiniquito,
  DatosDePlanillaNueva,
  MetodoDeComputo,
  PrestacionDeFiniquito,
} from '../../servicios/planillas.api';

/** Los días que, por omisión, abarca el rango de fechas de fin al abrir «Nueva planilla de finiquito». */
const DIAS_POR_OMISION = 30;

/** Lo que se escribe al crear una planilla de finiquito: el grupo y el rango de fechas de fin de quienes se liquidan. */
export interface EdicionDeFiniquitoNuevo {
  abierta: boolean;
  grupoDePagoId: string | null;
  /** Primer día del rango de fechas de fin. */
  desde: string;
  /** Último día del rango de fechas de fin. */
  hasta: string;
  fechaDePago: string;
}

export const finiquitoNuevoCerrado = (): EdicionDeFiniquitoNuevo => ({
  abierta: false,
  grupoDePagoId: null,
  desde: '',
  hasta: '',
  fechaDePago: '',
});

/** `AAAA-MM-DD` menos `dias` días, calculado en UTC para que el cambio de hora no mueva la fecha. */
export function restarDias(fecha: string, dias: number): string {
  const [anio, mes, dia] = fecha.split('-').map(Number) as [number, number, number];
  const resultado = new Date(Date.UTC(anio, mes - 1, dia - dias));
  return resultado.toISOString().slice(0, 10);
}

/** La ventana recién abierta: el último mes (hasta hoy) y, si hay un solo grupo, ese grupo ya elegido. */
export const finiquitoNuevoAbierto = (hoy: string, grupoUnico: string | null): EdicionDeFiniquitoNuevo => ({
  abierta: true,
  grupoDePagoId: grupoUnico,
  desde: restarDias(hoy, DIAS_POR_OMISION),
  hasta: hoy,
  fechaDePago: '',
});

/** Lo que falta o está al revés, por campo, antes de molestar al servidor. */
export function problemasDeFiniquitoNuevo(edicion: EdicionDeFiniquitoNuevo): Record<string, string> {
  const problemas: Record<string, string> = {};
  if (!edicion.grupoDePagoId) problemas.grupoDePagoId = 'Elija el grupo de pago de las personas que se liquidan.';
  if (!edicion.desde) problemas.desde = 'Escriba desde qué fecha de fin se liquida.';
  if (!edicion.hasta) problemas.hasta = 'Escriba hasta qué fecha de fin se liquida.';
  if (edicion.desde && edicion.hasta && edicion.hasta < edicion.desde) {
    problemas.hasta = 'El rango no puede terminar antes de empezar.';
  }
  return problemas;
}

/** Lo que se manda: la fecha de pago vacía deja que el servidor use el último día del rango. */
export const datosDeFiniquitoNuevo = (edicion: EdicionDeFiniquitoNuevo): DatosDePlanillaNueva => ({
  grupoDePagoId: edicion.grupoDePagoId ?? '',
  desde: edicion.desde,
  hasta: edicion.hasta,
  fechaDePago: edicion.fechaDePago || null,
  mesDeSeguridadSocial: null,
});

/** Lo que va a pasar al crear el finiquito, para decirlo en la confirmación. */
export const resumenDeFiniquitoNuevo = (edicion: EdicionDeFiniquitoNuevo, grupo: string): string =>
  `Se creará en borrador la planilla de finiquito de «${grupo}» para quienes terminaron su relación entre el ${formatearFecha(edicion.desde)} y el ${formatearFecha(edicion.hasta)}. Todavía no tendrá recibos: se arman al calcular.`;

export const NOMBRES_DE_PRESTACION: Record<PrestacionDeFiniquito, string> = {
  aguinaldo: 'Aguinaldo',
  bono_14: 'Bono 14',
  vacaciones: 'Vacaciones',
};

const NOMBRES_DE_METODO: Record<MetodoDeComputo, string> = {
  salario_vigente: 'Salario vigente',
  promedio: 'Promedio del período',
  doceava: 'Doceava parte',
};

/** Los cómputos agrupados por recibo, en el orden aguinaldo, Bono 14 y vacaciones y luego por período. */
export function computosPorRecibo(computos: ComputoDeFiniquito[]): Map<string, ComputoDeFiniquito[]> {
  const orden: PrestacionDeFiniquito[] = ['aguinaldo', 'bono_14', 'vacaciones'];
  const agrupados = new Map<string, ComputoDeFiniquito[]>();
  for (const computo of computos)
    agrupados.set(computo.reciboId, [...(agrupados.get(computo.reciboId) ?? []), computo]);
  for (const lista of agrupados.values()) {
    lista.sort(
      (a, b) =>
        orden.indexOf(a.prestacion) - orden.indexOf(b.prestacion) ||
        (a.periodoDePrestacion ?? '').localeCompare(b.periodoDePrestacion ?? ''),
    );
  }
  return agrupados;
}

/** El título de un cómputo: la prestación y, con aguinaldo o Bono 14, el período que empieza. */
export function tituloDelComputo(computo: ComputoDeFiniquito): string {
  const nombre = NOMBRES_DE_PRESTACION[computo.prestacion];
  return computo.periodoDePrestacion
    ? `${nombre} del período desde el ${formatearFecha(computo.periodoDePrestacion)}`
    : nombre;
}

/** Lo que explica el período saldado al declarar el saldo inicial (§26.7); `null` si no aplica. */
export function leyendaDelPeriodoSaldado(computo: ComputoDeFiniquito): string | null {
  if (!computo.cerradoAlCorte) return null;
  const corte = computo.saldoInicialAl ? ` (al ${formatearFecha(computo.saldoInicialAl)})` : '';
  return `Este período ya estaba cerrado cuando se declaró el saldo inicial${corte}: solo se paga lo que la empresa declaró como pendiente.`;
}

/** Lo que se hizo con los días suspendidos, en palabras sencillas; `null` si no hubo. */
export function leyendaDeLaSuspension({ diasSuspendidos, diasDelPromedio }: ComputoDeFiniquito): string | null {
  if (!diasSuspendidos) return null;
  return diasSuspendidos === diasDelPromedio
    ? 'Como estuvo suspendida todos esos días, no quedó nada que promediar: se usó el último salario ordinario.'
    : 'Los días suspendidos no se cuentan en el promedio, así la suspensión no baja el pago.';
}

/** Una fila del detalle: etiqueta y valor ya formateado. */
export interface FilaDelComputo {
  etiqueta: string;
  valor: string;
}

const quetzales = (valor: string | null): string => formatearMonto(valor);
const hayDinero = (valor: string | null): valor is string => valor !== null && Number(valor) !== 0;

/** Las filas del detalle de un cómputo que no tienen valor se omiten; el dinero sale vacío sin `montos.ver`. */
export function filasDelComputo(computo: ComputoDeFiniquito): FilaDelComputo[] {
  const filas: FilaDelComputo[] = [
    { etiqueta: 'Días computados', valor: formatearCantidad(computo.diasComputados, 'días', 2) },
    {
      etiqueta: 'Período computado',
      valor: `${formatearFecha(computo.computoDesde)} al ${formatearFecha(computo.computoHasta)}`,
    },
    {
      etiqueta: 'Ventana del promedio',
      valor: `${formatearFecha(computo.ventanaDesde)} al ${formatearFecha(computo.ventanaHasta)}`,
    },
    { etiqueta: 'Método', valor: NOMBRES_DE_METODO[computo.metodo] },
  ];
  if (computo.salarioUsado !== null) filas.push({ etiqueta: 'Salario usado', valor: quetzales(computo.salarioUsado) });
  if (computo.salarioAlternativo !== null) {
    filas.push({ etiqueta: 'Salario que no se usó', valor: quetzales(computo.salarioAlternativo) });
  }
  filas.push({ etiqueta: 'Divisor anual', valor: String(computo.divisorAnual) });
  filas.push(...filasDeSuspension(computo), ...filasDeVacaciones(computo), ...filasDeLoYaPagado(computo));
  if (computo.calculado !== null) filas.push({ etiqueta: 'Calculado', valor: quetzales(computo.calculado) });
  return filas;
}

function filasDeSuspension({ diasSuspendidos, diasDelPromedio }: ComputoDeFiniquito): FilaDelComputo[] {
  if (!diasSuspendidos) return [];
  return [{ etiqueta: 'Días suspendidos', valor: `${diasSuspendidos} de ${diasDelPromedio}` }];
}

function filasDeVacaciones(computo: ComputoDeFiniquito): FilaDelComputo[] {
  const dias = (etiqueta: string, valor: string | null): FilaDelComputo[] =>
    valor === null ? [] : [{ etiqueta, valor: formatearCantidad(valor, 'días', 2) }];
  return [
    ...dias('Días de derecho', computo.diasDeDerecho),
    ...dias('Días gozados', computo.diasGozados),
    // Antes de los pendientes: debajo de ellos se leía como parte de lo que falta gozar.
    ...dias('Gozados por adelantado, según el saldo inicial', computo.diasACuentaDelSaldoInicial),
    ...dias('Días pendientes del saldo inicial', computo.diasDelSaldoInicial ?? computo.diasPendientesIniciales),
    ...dias('Días que se pagan', computo.diasPagados),
    ...(computo.cuentaPorAnio ? [{ etiqueta: 'Año por año', valor: computo.cuentaPorAnio }] : []),
  ];
}

function filasDeLoYaPagado(computo: ComputoDeFiniquito): FilaDelComputo[] {
  const filas: FilaDelComputo[] = [];
  if (hayDinero(computo.yaPagado)) filas.push({ etiqueta: 'Ya pagado', valor: quetzales(computo.yaPagado) });
  if (hayDinero(computo.yaPagadoPorCondicion)) {
    filas.push({ etiqueta: 'De ello, pagado por su condición', valor: quetzales(computo.yaPagadoPorCondicion) });
  }
  if (hayDinero(computo.yaPagadoPorSaldoInicial)) {
    filas.push({ etiqueta: 'De ello, del saldo inicial', valor: quetzales(computo.yaPagadoPorSaldoInicial) });
  }
  if (hayDinero(computo.pendienteDelSaldoInicial)) {
    filas.push({
      etiqueta: 'Pendiente declarado en el saldo inicial',
      valor: quetzales(computo.pendienteDelSaldoInicial),
    });
  }
  return filas;
}
