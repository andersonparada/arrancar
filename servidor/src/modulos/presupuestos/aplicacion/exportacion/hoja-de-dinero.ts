/** «Dinero por mes», puesto en hojas. Sin Excel: solo qué va en cada columna. */
import type { DineroPorMesDto, GrupoDeDineroDto, MesDeDineroDto } from '../../dominio/dinero/salida.js';
import type { CeldaDeContraReal, ColumnaDeContraReal, HojaDeContraReal } from './hoja-de-contra-real.js';
import type { LibroDeContraReal } from './hoja-de-contra-real.js';

type Fila = CeldaDeContraReal[];

const texto = (titulo: string, ancho: number): ColumnaDeContraReal => ({ titulo, tipo: 'texto', ancho });
const monto = (titulo: string): ColumnaDeContraReal => ({ titulo, tipo: 'monto', ancho: 18 });

const IMPUESTOS = { iva: 'IVA por pagar', isr: 'ISR por pagar', ict: 'ICT por pagar' };

const AVISOS: Record<string, string> = {
  sin_presupuesto_principal: 'No hay un presupuesto principal: no se incluye nada previsto.',
  sin_regimen: 'No se calcularon impuestos: falta el régimen de la empresa.',
  sin_regla: 'No se calcula el impuesto de su régimen.',
  isr_sobre_utilidades: 'El ISR sobre utilidades no se calcula.',
  meses_sin_declarar: 'Hay meses sin declarar: su impuesto va en el mes actual.',
  impuestos_a_mano: 'Los impuestos no se calculan: anótelos en un rubro «Solo dinero».',
  impuesto_anotado_a_mano: 'Hay un impuesto anotado en un rubro y otro calculado: revise que no vaya dos veces.',
};

const filasDeMeses = (meses: readonly MesDeDineroDto[]): Fila[] =>
  meses.map((m) => [m.mes.slice(0, 7), m.empieza, m.entra, m.sale, m.termina]);

const filasDeDetalle = (meses: readonly MesDeDineroDto[]): Fila[] =>
  meses.flatMap((m) => [
    ...m.lineas.map((linea): Fila => {
      const sentido = linea.sentido === 'entra' ? 'Entra' : 'Sale';
      return [m.mes.slice(0, 7), sentido, linea.origen, linea.concepto ?? 'Solo el total', linea.monto];
    }),
    ...m.impuestos.map((i): Fila => [m.mes.slice(0, 7), 'Sale', 'Impuestos', IMPUESTOS[i.clase], i.monto]),
  ]);

const filasDeGrupos = (grupos: readonly GrupoDeDineroDto[], cuando: string): Fila[] =>
  grupos.flatMap((grupo) =>
    grupo.detalle
      ? grupo.detalle.map((d): Fila => [cuando, grupo.titulo, d.nombre, d.monto])
      : [[cuando, grupo.titulo, 'Solo el total', grupo.total]],
  );

const filasDeAtrasados = ({ porResponder, sinConfirmar }: DineroPorMesDto): Fila[] => [
  ...porResponder.map((p): Fila => ['¿Todavía lo va a gastar? (ya sumado)', p.rubro, p.mes.slice(0, 7), p.monto]),
  ...sinConfirmar.map((p): Fila => ['¿Todavía lo espera? (sin sumar)', p.rubro, p.mes.slice(0, 7), p.monto]),
];

const filasDeSiembras = ({ siembras }: DineroPorMesDto): Fila[] =>
  (siembras?.siembras ?? []).flatMap((s) => s.porMes.map((m): Fila => [s.nombre, m.mes.slice(0, 7), m.monto]));

const hojaPorMes = ({ meses }: DineroPorMesDto): HojaDeContraReal => ({
  nombre: 'Por mes',
  columnas: [texto('Mes', 22), monto('Empieza'), monto('Entra'), monto('Sale'), monto('Termina')],
  filas: filasDeMeses(meses),
});

const hojaDeDetalle = ({ meses }: DineroPorMesDto): HojaDeContraReal => ({
  nombre: 'Detalle',
  columnas: [texto('Mes', 12), texto('Entra o sale', 14), texto('De dónde', 24), texto('Concepto', 40), monto('Monto')],
  filas: filasDeDetalle(meses),
});

const hojaDeHoy = (dinero: DineroPorMesDto): HojaDeContraReal => ({
  nombre: 'Hoy y atrasado',
  columnas: [texto('Qué es', 38), texto('De dónde o rubro', 28), texto('Detalle o mes', 28), monto('Monto')],
  filas: [
    ...filasDeGrupos(dinero.saldos, 'Tiene hoy'),
    ...filasDeGrupos(dinero.leDebenVencido, 'Le deben y ya venció (sin sumar)'),
    ...filasDeAtrasados(dinero),
  ],
});

function hojasDe(dinero: DineroPorMesDto): HojaDeContraReal[] {
  const hojas = [hojaPorMes(dinero), hojaDeDetalle(dinero), hojaDeHoy(dinero)];
  const filas = filasDeSiembras(dinero);
  if (filas.length === 0) return hojas;
  const columnas = [texto('Siembra', 32), texto('Mes', 12), monto('Previsto (sin sumar)')];
  return [...hojas, { nombre: 'Siembras', columnas, filas }];
}

function notasDe({ avisos, incompleto, primerMesEnQueFalta }: DineroPorMesDto): string[] {
  const falta = primerMesEnQueFalta
    ? `Falta dinero desde ${primerMesEnQueFalta.mes.slice(0, 7)}: Q${primerMesEnQueFalta.falta}.`
    : 'En estos meses no falta dinero.';
  const parcial = incompleto ? ['Incompleto: falta algo de fondos o cuentas que usted no ve.'] : [];
  return [falta, ...parcial, ...avisos.map((aviso) => AVISOS[aviso] ?? aviso)];
}

export interface DatosDelLibroDeDinero {
  empresa: { nombre: string; nit: string | null };
  dinero: DineroPorMesDto;
  generado: string;
}

export function libroDeDinero({ empresa, dinero, generado }: DatosDelLibroDeDinero): LibroDeContraReal {
  return {
    encabezado: [
      [empresa.nombre],
      ['NIT', empresa.nit ?? 'Sin NIT'],
      ['Reporte', 'Dinero por mes'],
      ['Tiene hoy', Number(dinero.empieza)],
      ['Generado el', generado],
    ],
    hojas: hojasDe(dinero),
    notas: notasDe(dinero),
  };
}
