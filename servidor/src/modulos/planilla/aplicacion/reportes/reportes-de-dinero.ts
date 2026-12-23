import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { FilaDeReporte } from '../dto/reporte.dto.js';
import {
  columna,
  NOTA_DE_ALCANCE,
  type DefinicionDeReporte,
  type FiltroDeLectura,
  type FuentesDeReporte,
  type LecturaDeReporte,
} from './definicion-de-reporte.js';
import { NOTA_DEL_EFECTIVO_EN_CUSTODIA, seccionDeRetirosAbiertos } from './retiros-abiertos.js';

/** Por destino, localidad y departamento, con lo que quedó por asignar (§3.14). */
export const costoDeLaManoDeObra: DefinicionDeReporte = {
  clave: 'costo-de-la-mano-de-obra',
  titulo: 'Costo de la mano de obra',
  conMontos: true,
  columnas: [
    columna('destino', 'Destino'),
    columna('localidad', 'Localidad'),
    columna('departamento', 'Departamento'),
    columna('recibos', 'Recibos', 'entero'),
    columna('salarial', 'Costo salarial', 'dinero'),
    columna('cargas', 'Cargas y provisiones', 'dinero'),
    columna('total', 'Total', 'dinero'),
    columna('cuotaAsumida', 'Cuota laboral asumida por la empresa', 'dinero'),
  ],
  sumar: ['salarial', 'cargas', 'total', 'cuotaAsumida'],
  notas: [
    NOTA_DE_ALCANCE,
    'La cuota laboral del IGSS que asume la empresa no es costo de la mano de obra: no entra en el total.',
  ],
  leer: (fuentes, _operador, filtro) => fuentes.consultas.costoDeLaManoDeObra(filtro),
};

/** Lo provisionado y lo pagado de cada prestación por trabajador: la referencia del finiquito. */
export const saldosDeProvisiones: DefinicionDeReporte = {
  clave: 'saldos-de-provisiones',
  titulo: 'Saldos de provisiones y de descuentos',
  conMontos: true,
  columnas: [
    columna('codigo', 'Código'),
    columna('trabajador', 'Trabajador'),
    columna('aguinaldo', 'Aguinaldo', 'dinero'),
    columna('bono14', 'Bono 14', 'dinero'),
    columna('vacaciones', 'Vacaciones', 'dinero'),
    columna('indemnizacion', 'Indemnización', 'dinero'),
    columna('descuentoPendiente', 'Descuento pendiente de cobrar', 'dinero'),
  ],
  sumar: ['aguinaldo', 'bono14', 'vacaciones', 'indemnizacion', 'descuentoPendiente'],
  notas: [
    NOTA_DE_ALCANCE,
    'Saldo = saldo inicial más lo provisionado menos lo pagado, hasta la fecha final. Es referencia: el finiquito calcula sus propias cifras.',
    'El descuento pendiente es lo que no se pudo descontar por falta de neto; el saldo por préstamo llegará con la pantalla de descuentos.',
  ],
  leer: (fuentes, _operador, filtro) => fuentes.consultas.saldosDeProvisiones(filtro),
};

const NOTA_DEL_PAGADO_DE_UN_RETIRO = `En el efectivo de un retiro, «pagado» es solo lo entregado con firma o huella; lo repartido y sin entregar sale en «Por pagar: pendiente de entrega (en custodia)». ${NOTA_DEL_EFECTIVO_EN_CUSTODIA}`;

const esDeUnRetiro = ({ forma }: FilaDeReporte): boolean =>
  forma === 'Efectivo de un retiro' || String(forma).startsWith('Por pagar: pendiente de entrega');

/** Los retiros solo se nombran si la empresa lleva Bancos o si ya hay efectivo de retiros que mostrar. */
async function leerSueldosPagadosYPorPagar(
  fuentes: FuentesDeReporte,
  operador: Operador,
  filtro: FiltroDeLectura,
): Promise<LecturaDeReporte> {
  const filas = await fuentes.consultas.sueldosPagadosYPorPagar(filtro);
  const abiertos = filtro.verPagos ? await fuentes.consultas.retirosAbiertos(filtro) : [];
  const conRetiros = filtro.conBancos || abiertos.length > 0;
  const notas = conRetiros || filas.some(esDeUnRetiro) ? [NOTA_DEL_PAGADO_DE_UN_RETIRO] : [];
  if (!conRetiros) return { filas, notas };
  if (!filtro.verPagos) {
    return { filas, notas: [...notas, 'Los retiros de efectivo abiertos se ven con el permiso de ver pagos.'] };
  }
  const politica = await fuentes.politicaDeContingencia.leer(operador);
  const entera = await fuentes.consultas.veLaEmpresaEntera();
  const seccion = seccionDeRetirosAbiertos(abiertos, { entera, diasParaAviso: politica.diasParaAvisoDeRetiro });
  return { filas, notas, secciones: [seccion] };
}

/** Por planilla y forma de pago, con lo que falta pagar. */
export const sueldosPagadosYPorPagar: DefinicionDeReporte = {
  clave: 'sueldos-pagados-y-por-pagar',
  titulo: 'Sueldos pagados y por pagar',
  conMontos: true,
  columnas: [
    columna('planilla', 'Planilla'),
    columna('grupo', 'Grupo de pago'),
    columna('hasta', 'Al', 'fecha'),
    columna('forma', 'Forma de pago'),
    columna('pagador', 'Pagado por'),
    columna('monto', 'Monto', 'dinero'),
  ],
  sumar: ['monto'],
  notas: [
    NOTA_DE_ALCANCE,
    'Cada planilla sale con una fila por forma de pago usada y otra «Por pagar» con lo que falta. El pago en efectivo sin banco sale con quien pagó.',
  ],
  leer: leerSueldosPagadosYPorPagar,
};

/** Las prestaciones de los finiquitos: por grupo, trabajador, causa y prestación (§23.4.7). */
export const finiquitosDelPeriodo: DefinicionDeReporte = {
  clave: 'finiquitos-del-periodo',
  titulo: 'Finiquitos del período',
  conMontos: true,
  columnas: [
    columna('planilla', 'Planilla'),
    columna('grupo', 'Grupo de pago'),
    columna('codigo', 'Código'),
    columna('trabajador', 'Trabajador'),
    columna('causa', 'Causa'),
    columna('prestacion', 'Prestación'),
    columna('periodoDePrestacion', 'Período de la prestación', 'fecha'),
    columna('calculado', 'Calculado', 'dinero'),
    columna('yaPagado', 'Ya pagado', 'dinero'),
    columna('monto', 'A pagar', 'dinero'),
  ],
  sumar: ['calculado', 'yaPagado', 'monto'],
  notas: [NOTA_DE_ALCANCE, 'Las planillas de finiquito con fin de período en las fechas pedidas.'],
  leer: (fuentes, _operador, filtro) => fuentes.consultas.finiquitosDelPeriodo(filtro),
};
