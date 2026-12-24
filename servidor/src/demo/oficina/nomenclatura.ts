/**
 * La nomenclatura de la oficina y sus enlaces, que se importan por Excel como lo haría un contador. El sistema no trae
 * una: esta es de la demo.
 */
import type { Rubro } from '../../modulos/contabilidad/dominio/rubros.js';
import { libroDeExcel, type Celda } from '../excel.js';

export interface CuentaDeLaNomenclatura {
  codigo: string;
  nombre: string;
  rubro: Rubro | null;
  pideTercero?: boolean;
}

const mayor = (codigo: string, nombre: string): CuentaDeLaNomenclatura => ({ codigo, nombre, rubro: null });
const detalle = (codigo: string, nombre: string, rubro: Rubro): CuentaDeLaNomenclatura => ({ codigo, nombre, rubro });

export const NOMENCLATURA: readonly CuentaDeLaNomenclatura[] = [
  mayor('1', 'Activo'),
  mayor('1.1', 'Activo corriente'),
  mayor('1.1.01', 'Efectivo'),
  detalle('1.1.01.01', 'Bancos', 'efectivo'),
  detalle('1.1.01.02', 'Efectivo para planilla', 'efectivo'),
  mayor('1.1.02', 'Cuentas por cobrar'),
  { ...detalle('1.1.02.01', 'Clientes', 'cuentas_por_cobrar'), pideTercero: true },
  detalle('1.1.02.02', 'Cuentas por cobrar a empleados', 'cuentas_por_cobrar'),
  mayor('1.1.03', 'Impuestos'),
  detalle('1.1.03.01', 'IVA crédito fiscal', 'impuestos_por_recuperar'),
  mayor('1.2', 'Otros activos'),
  mayor('1.2.01', 'Cuentas de enlace'),
  detalle('1.2.01.01', 'Puente de apertura', 'otros_activos'),
  mayor('2', 'Pasivo'),
  mayor('2.1', 'Pasivo corriente'),
  mayor('2.1.01', 'Cuentas por pagar'),
  detalle('2.1.01.01', 'Proveedores', 'proveedores'),
  mayor('2.1.02', 'Impuestos por pagar'),
  detalle('2.1.02.01', 'IVA débito fiscal', 'impuestos_por_pagar'),
  detalle('2.1.02.02', 'IVA por pagar', 'impuestos_por_pagar'),
  detalle('2.1.02.03', 'ISR por pagar', 'impuestos_por_pagar'),
  detalle('2.1.02.04', 'Retenciones de ISR por pagar', 'retenciones_por_pagar'),
  detalle('2.1.02.05', 'ISR retenido a asalariados por pagar', 'retenciones_por_pagar'),
  mayor('2.1.03', 'Obligaciones laborales'),
  detalle('2.1.03.01', 'Sueldos por pagar', 'beneficios_a_empleados'),
  detalle('2.1.03.02', 'Cuotas del IGSS por pagar', 'beneficios_a_empleados'),
  detalle('2.1.03.03', 'Provisión de aguinaldo', 'beneficios_a_empleados'),
  detalle('2.1.03.04', 'Provisión de Bono 14', 'beneficios_a_empleados'),
  detalle('2.1.03.05', 'Provisión de vacaciones', 'beneficios_a_empleados'),
  detalle('2.1.03.06', 'Provisión de indemnización', 'beneficios_a_empleados'),
  mayor('3', 'Patrimonio'),
  mayor('3.1', 'Capital y resultados'),
  mayor('3.1.01', 'Capital y reservas'),
  detalle('3.1.01.01', 'Capital', 'capital'),
  detalle('3.1.01.02', 'Reserva legal', 'reservas'),
  detalle('3.1.01.03', 'Resultados acumulados', 'resultados_acumulados'),
  detalle('3.1.01.04', 'Resultado del ejercicio', 'resultado_del_ejercicio'),
  mayor('4', 'Ingresos'),
  mayor('4.1', 'Ingresos de operación'),
  mayor('4.1.01', 'Ventas y otros'),
  detalle('4.1.01.01', 'Ventas', 'ingresos_ordinarios'),
  detalle('4.1.01.02', 'Otros ingresos', 'otros_ingresos'),
  mayor('5', 'Gastos'),
  mayor('5.1', 'Gastos de operación'),
  mayor('5.1.01', 'Personal'),
  detalle('5.1.01.01', 'Sueldos', 'gastos_de_administracion'),
  detalle('5.1.01.02', 'Bonificación incentivo', 'gastos_de_administracion'),
  detalle('5.1.01.03', 'Cuotas patronales', 'gastos_de_administracion'),
  detalle('5.1.01.04', 'Aguinaldo', 'gastos_de_administracion'),
  detalle('5.1.01.05', 'Bono 14', 'gastos_de_administracion'),
  detalle('5.1.01.06', 'Vacaciones', 'gastos_de_administracion'),
  detalle('5.1.01.07', 'Indemnización', 'gastos_de_administracion'),
  mayor('5.1.02', 'Gastos generales'),
  detalle('5.1.02.01', 'Alquiler', 'gastos_de_administracion'),
  detalle('5.1.02.02', 'Suministros', 'gastos_de_administracion'),
  detalle('5.1.02.03', 'Servicios', 'gastos_de_administracion'),
  detalle('5.1.02.04', 'Honorarios', 'gastos_de_administracion'),
  detalle('5.1.02.05', 'Gastos bancarios', 'gastos_financieros'),
  detalle('5.1.02.06', 'Pérdidas no deducibles', 'otros_gastos'),
  mayor('6', 'Impuesto sobre la renta'),
  mayor('6.1', 'Impuesto del ejercicio'),
  mayor('6.1.01', 'Impuesto corriente'),
  detalle('6.1.01.01', 'Gasto de ISR', 'impuesto_sobre_la_renta'),
];

const ENCABEZADOS = [
  ...['Código', 'Nombre', 'Es de detalle', 'Naturaleza', 'Tipo', 'Rubro', 'Corriente', 'Clase de flujo'],
  ...['Es monetaria', 'Pide tercero', 'Pide centro de costo', 'Es de control', 'Tratamiento fiscal', 'Activa'],
];

const si = (cumple: boolean): string => (cumple ? 'Sí' : 'No');

/** Activo corriente y pasivo corriente. */
const GRUPOS_CORRIENTES = ['1.1.', '2.1.'];

/** Lo que sale del grupo de la cuenta (su código). */
function clasificacionDe({ codigo, rubro }: CuentaDeLaNomenclatura) {
  const grupo = codigo[0]!;
  const resultados = grupo >= '4';
  return {
    naturaleza: ['2', '3', '4'].includes(grupo) ? 'acreedora' : 'deudora',
    tipo: resultados ? 'resultados' : 'balance',
    flujo: rubro === 'efectivo' ? 'efectivo' : 'operacion',
    conFlujo: rubro !== null && !resultados,
    tratamiento: rubro !== null && resultados ? 'deducible' : 'no_aplica',
    // El balance general separa corriente de no corriente solo por este dato.
    corriente: rubro !== null && GRUPOS_CORRIENTES.some((inicio) => codigo.startsWith(inicio)),
  };
}

function filaDe(cuenta: CuentaDeLaNomenclatura): Celda[] {
  const { codigo, nombre, rubro, pideTercero = false } = cuenta;
  const { naturaleza, tipo, flujo, conFlujo, tratamiento, corriente } = clasificacionDe(cuenta);
  return [
    ...[codigo, nombre, si(rubro !== null), naturaleza, tipo, rubro ?? '', si(corriente), conFlujo ? flujo : ''],
    ...['No', si(pideTercero), 'No', 'No', tratamiento, 'Sí'],
  ];
}

export const libroDeCuentas = (): Promise<Buffer> => libroDeExcel(ENCABEZADOS, NOMENCLATURA.map(filaDe));

/** El código de la cuenta de detalle con ese nombre. */
export function codigoDe(nombre: string): string {
  const cuenta = NOMENCLATURA.find((una) => una.nombre === nombre && una.rubro !== null);
  if (!cuenta) throw new Error(`La nomenclatura de la demo no tiene la cuenta «${nombre}».`);
  return cuenta.codigo;
}
