/** Lo que A y B deben cumplir en cada fin de mes: el balance, las cuadraturas y los saldos de la tabla. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from '../cliente.js';
import type { Diferencias } from '../comparar.js';
import { balanceAl, cuadraturasAl, type Balance } from './lecturas.js';

/**
 * Los dos avisos fijos que Planilla pone en toda cuadratura, con o sin empleados: no lleva auxiliar de sueldos ni de
 * cuotas (se comprueban en el mayor) y recuerda el IVA de la especie. Cualquier otro pendiente es una diferencia.
 */
const AVISOS_FIJOS_DE_PLANILLA = [/no tienen auxiliar en Planilla/, /La especie entregada al personal/];

export interface Control {
  cliente: ClienteDeDemo;
  diferencias: Diferencias;
}

async function cuadraturas({ cliente, diferencias }: Control, corte: string): Promise<void> {
  const reporte = await cuadraturasAl(cliente, corte);
  const sinEsperar = reporte.pendientes.filter(
    ({ modulo, mensaje }) => modulo !== 'Planilla' || !AVISOS_FIJOS_DE_PLANILLA.some((aviso) => aviso.test(mensaje)),
  );
  const detalle = JSON.stringify([reporte.diferencias, reporte.sinEnlace, sinEsperar]);
  const limpia = reporte.diferencias.length + reporte.sinEnlace.length + sinEsperar.length === 0;
  diferencias.exigir(`cuadraturas al ${corte}: ${detalle}`, limpia);
}

/** Los saldos esperados con su signo natural, como los escribe la tabla: `[cuenta, monto]`. */
export type SaldosEsperados = readonly (readonly [cuenta: string, monto: number])[];

const DE_SALDO_DEUDOR = ['Bancos', 'Clientes', 'IVA crédito fiscal', 'Puente de apertura', 'Gasto de ISR'];

export async function comprobarFinDeMes(control: Control, corte: string, saldos: SaldosEsperados): Promise<Balance> {
  const { cliente, diferencias } = control;
  const balance = await balanceAl(cliente, corte);
  diferencias.exigir(`balance de comprobación al ${corte}: el debe y el haber no son iguales`, balance.cuadra);
  for (const [cuenta, monto] of saldos) {
    const signo = DE_SALDO_DEUDOR.includes(cuenta) ? 1 : -1;
    diferencias.monto(`${cuenta} al ${corte}`, signo * balance.saldo(cuenta) || 0, monto);
  }
  await cuadraturas(control, corte);
  return balance;
}

export async function comprobarHechos({ cliente, diferencias }: Control): Promise<void> {
  const { elementos } = await cliente.get<{ elementos: { estado: string; nombre: string }[] }>(
    '/api/contabilidad/reportes/hechos-sin-partida',
  );
  const faltan = elementos.filter(({ estado }) => estado !== 'sin_partida').map(({ nombre }) => nombre);
  diferencias.exigir(`hechos sin partida: ${faltan.join(', ')}`, faltan.length === 0);
}

interface BalanceGeneral {
  secciones: { clave: string; nombre: string; actual: string }[];
  totalPatrimonio: { actual: string };
}

const balanceGeneralAl = ({ cliente }: Control, corte: string): Promise<BalanceGeneral> =>
  cliente.get<BalanceGeneral>(`/api/contabilidad/reportes/balance-general?corte=${corte}`);

export async function patrimonioAl(control: Control, corte: string): Promise<number> {
  const { totalPatrimonio } = await balanceGeneralAl(control, corte);
  return aCentavos(totalPatrimonio.actual);
}

const SECCIONES_NO_CORRIENTES = ['activo_no_corriente', 'pasivo_no_corriente'];

/** A y B no tienen nada a más de doce meses: lo que salga como no corriente es una cuenta mal clasificada. */
export async function comprobarSinNoCorriente(control: Control, corte: string): Promise<void> {
  const { secciones } = await balanceGeneralAl(control, corte);
  for (const clave of SECCIONES_NO_CORRIENTES) {
    const seccion = secciones.find((una) => una.clave === clave);
    if (!seccion) control.diferencias.exigir(`al balance general le falta la sección ${clave}`, false);
    else control.diferencias.monto(`${seccion.nombre} al ${corte}`, aCentavos(seccion.actual), 0);
  }
}
