import type { Consulta } from '@/modulos/core/servicios/cliente-http';
import { aFechaIso, errorDelPeriodo } from '@/modulos/core/utilidades/periodos-de-reporte';

export type ClaveDeReporteDeCartera =
  | 'antiguedad'
  | 'saldos-por-cliente'
  | 'estado-de-cuenta'
  | 'documentos-por-vencer'
  | 'cobros-realizados'
  | 'saldos-a-favor'
  | 'castigos';

export type CampoDeCartera =
  | 'corte'
  | 'desde'
  | 'hasta'
  | 'clienteId'
  | 'clase'
  | 'por'
  | 'dias'
  | 'forma'
  | 'medio'
  | 'cuentaBancariaId'
  | 'mostrarAnulados';

/** El texto vacío es «todos» (o «hoy» y «este mes», que pone el servidor). */
export interface FiltrosDeCartera {
  corte: string;
  desde: string;
  hasta: string;
  clienteId: string;
  clase: string;
  por: string;
  dias: string;
  forma: string;
  medio: string;
  cuentaBancariaId: string;
  mostrarAnulados: boolean;
}

export interface DefinicionDeCartera {
  /** También es la dirección en la API y en la pantalla. */
  clave: ClaveDeReporteDeCartera;
  titulo: string;
  descripcion: string;
  campos: CampoDeCartera[];
  /** El estado de cuenta es de un solo cliente. */
  clienteObligatorio?: boolean;
}

const AL_CORTE: CampoDeCartera[] = ['corte', 'clienteId', 'clase'];
const DEL_PERIODO: CampoDeCartera[] = ['desde', 'hasta', 'clienteId', 'clase'];

export const DEFINICIONES_DE_CARTERA: DefinicionDeCartera[] = [
  {
    clave: 'antiguedad',
    titulo: 'Antigüedad de saldos',
    descripcion: 'Lo que deben los clientes, repartido por los días de atraso.',
    campos: [...AL_CORTE, 'por'],
  },
  {
    clave: 'saldos-por-cliente',
    titulo: 'Saldos por cliente',
    descripcion: 'Por cobrar, vencido y a favor; deudores y acreedores por separado.',
    campos: AL_CORTE,
  },
  {
    clave: 'estado-de-cuenta',
    titulo: 'Estado de cuenta de un cliente',
    descripcion: 'Los movimientos de un cliente con su saldo corrido.',
    campos: [...DEL_PERIODO, 'mostrarAnulados'],
    clienteObligatorio: true,
  },
  {
    clave: 'documentos-por-vencer',
    titulo: 'Documentos por vencer',
    descripcion: 'Lo que vence en los próximos días, para cobrarlo a tiempo.',
    campos: [...AL_CORTE, 'dias'],
  },
  {
    clave: 'cobros-realizados',
    titulo: 'Cobros realizados',
    descripcion: 'Lo cobrado en el período, con los anulados y rechazados aparte.',
    campos: [...DEL_PERIODO, 'forma', 'medio', 'cuentaBancariaId'],
  },
  {
    clave: 'saldos-a-favor',
    titulo: 'Saldos a favor de clientes',
    descripcion: 'Anticipos, pagos de más y notas sin aplicar, con sus días.',
    campos: AL_CORTE,
  },
  {
    clave: 'castigos',
    titulo: 'Castigos y recuperaciones',
    descripcion: 'Las deudas dadas por incobrables y lo que se recuperó después.',
    campos: DEL_PERIODO,
  },
];

export const definicionDeCartera = (clave: string): DefinicionDeCartera | undefined =>
  DEFINICIONES_DE_CARTERA.find((definicion) => definicion.clave === clave);

export const DIAS_MAXIMOS_POR_VENCER = 365;

/** Hoy como corte, y del primero del mes a hoy como período. */
export function filtrosInicialesDeCartera(hoy: Date): FiltrosDeCartera {
  const fecha = aFechaIso(hoy);
  return {
    corte: fecha,
    desde: `${fecha.slice(0, 8)}01`,
    hasta: fecha,
    clienteId: '',
    clase: 'todas',
    por: 'vencimiento',
    dias: '30',
    forma: '',
    medio: '',
    cuentaBancariaId: '',
    mostrarAnulados: false,
  };
}

/** Lo que se manda al servidor: solo los campos del reporte que no quedaron en «todos». */
export function consultaDeCartera({ campos }: DefinicionDeCartera, filtros: FiltrosDeCartera): Consulta {
  const consulta: Consulta = {};
  for (const campo of campos) {
    const valor = filtros[campo];
    if (valor !== '' && valor !== false) consulta[campo] = valor;
  }
  return consulta;
}

export type ErroresDeCartera = Partial<Record<CampoDeCartera, string>>;

function errorDeLosDias(dias: string): string | null {
  const numero = Number(dias);
  const valido = Number.isInteger(numero) && numero >= 1 && numero <= DIAS_MAXIMOS_POR_VENCER;
  return valido ? null : `Escriba un número de días entre 1 y ${DIAS_MAXIMOS_POR_VENCER}.`;
}

/** Lo que se puede revisar sin preguntar al servidor; cada mensaje dice cómo corregir. */
export function erroresDeCartera(definicion: DefinicionDeCartera, filtros: FiltrosDeCartera): ErroresDeCartera {
  const errores: ErroresDeCartera = {};
  const { campos, clienteObligatorio } = definicion;
  if (clienteObligatorio && !filtros.clienteId) errores.clienteId = 'Elija el cliente del estado de cuenta.';
  if (campos.includes('desde')) {
    const error = errorDelPeriodo(filtros);
    if (error) errores.desde = error;
  }
  const dias = campos.includes('dias') ? errorDeLosDias(filtros.dias) : null;
  if (dias) errores.dias = dias;
  return errores;
}
