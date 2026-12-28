import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { ComputoDeFiniquito, MetodoDeComputo } from '../../dominio/calculo/finiquito/tipos.js';

/** Lo que de un cómputo hace falta para explicarlo; el dinero, en centavos. */
export interface DatosDeLaCuenta {
  metodo: MetodoDeComputo;
  desde: string;
  hasta: string;
  dias: number;
  suspendidos: number;
  sinDeclarar: boolean;
  /** El saldo inicial daba el período por cerrado: solo cuenta lo que dejó pendiente. */
  cerradoAlCorte: boolean;
  ganado: number;
  salarioUsado: number;
  calculado: number;
  yaPagado: number;
  aPagar: number;
}

/** Un renglón de «cómo se calculó»: un texto, un rango de fechas o un monto. */
export interface RenglonDeLaCuenta {
  rotulo: string;
  texto: string | null;
  rango: { desde: string; hasta: string } | null;
  /** En texto con dos decimales. */
  monto: string | null;
}

const vacio = { texto: null, rango: null, monto: null };
const deTexto = (rotulo: string, texto: string): RenglonDeLaCuenta => ({ ...vacio, rotulo, texto });
const deDinero = (rotulo: string, centavos: number): RenglonDeLaCuenta => ({
  ...vacio,
  rotulo,
  monto: deCentavos(centavos),
});

function textoDeSuspendidos({ sinDeclarar, suspendidos }: DatosDeLaCuenta): string {
  if (sinDeclarar) return 'Sin declarar';
  return suspendidos > 0 ? String(suspendidos) : 'Ninguno';
}

function delTiempo(datos: DatosDeLaCuenta): RenglonDeLaCuenta[] {
  const { desde, hasta, dias } = datos;
  return [
    { ...vacio, rotulo: 'Tiempo que cuenta', rango: { desde, hasta } },
    deTexto('Días que cuentan', String(dias)),
    deTexto('Días suspendidos', textoDeSuspendidos(datos)),
  ];
}

function delPromedioGanado({ ganado, salarioUsado, suspendidos, dias }: DatosDeLaCuenta): RenglonDeLaCuenta[] {
  const rotulos = {
    ninguno: 'Promedio mensual (lo ganado ÷ 12)',
    algunos: 'Promedio mensual sin los días suspendidos',
    todos: 'Último salario (estuvo suspendido todo el tiempo)',
  };
  const cuales = suspendidos === 0 ? 'ninguno' : suspendidos < dias ? 'algunos' : 'todos';
  return [deDinero('Salario ganado en el período', ganado), deDinero(rotulos[cuales], salarioUsado)];
}

function deLaBase(datos: DatosDeLaCuenta): RenglonDeLaCuenta[] {
  if (datos.metodo === 'doceava') return delPromedioGanado(datos);
  const rotulo =
    datos.metodo === 'salario_vigente' ? 'Sueldo vigente, por los días que cuentan' : 'Promedio de lo ganado';
  return [deDinero(rotulo, datos.salarioUsado)];
}

/** Por qué le toca esa cifra a la persona, renglón por renglón; sin ver montos, solo el tiempo. */
export function cuentaDeLaPrestacion(datos: DatosDeLaCuenta, { verMontos }: { verMontos: boolean }) {
  if (!verMontos) return delTiempo(datos);
  const base = datos.cerradoAlCorte ? [] : deLaBase(datos);
  const corresponde = datos.cerradoAlCorte ? 'Pendiente según el saldo inicial' : 'Le corresponde del período';
  return [
    ...delTiempo(datos),
    ...base,
    deDinero(corresponde, datos.calculado),
    deDinero('Ya pagado', datos.yaPagado),
    deDinero('Falta pagar', datos.aPagar),
  ];
}

/** La cuenta de un cómputo recién hecho; sin él, no hay nada que explicar. */
export function cuentaDelComputo(computo: ComputoDeFiniquito | null, vista: { verMontos: boolean }) {
  if (computo === null) return [];
  const { parametros } = computo;
  const datos: DatosDeLaCuenta = {
    metodo: computo.metodo,
    desde: computo.computoDesde,
    hasta: computo.computoHasta,
    dias: Number(computo.diasComputados),
    suspendidos: Number(parametros['diasSuspendidos'] ?? 0),
    sinDeclarar: parametros['diasSuspendidosSinDeclarar'] === true,
    cerradoAlCorte: parametros['cerradoAlCorte'] === true,
    ganado: computo.baseDeLaVentana,
    salarioUsado: computo.salarioUsado,
    calculado: computo.calculado,
    yaPagado: computo.yaPagado,
    aPagar: computo.monto,
  };
  return cuentaDeLaPrestacion(datos, vista);
}
