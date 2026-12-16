import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte } from './definicion-de-reporte.js';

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
  ],
  sumar: ['salarial', 'cargas', 'total'],
  notas: [
    NOTA_DE_ALCANCE,
    'Por ciclo y por labor llegará con los módulos de Cultivos y Ganadería, que aún no reparten el costo.',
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
  leer: (fuentes, _operador, filtro) => fuentes.consultas.sueldosPagadosYPorPagar(filtro),
};

/** El ISR retenido de cada mes para la declaración, y su pago a la SAT. */
export const isrRetenidoPorMes: DefinicionDeReporte = {
  clave: 'isr-retenido-por-mes',
  titulo: 'ISR retenido por mes',
  conMontos: true,
  columnas: [
    columna('mes', 'Mes', 'fecha'),
    columna('recibos', 'Recibos con retención', 'entero'),
    columna('retenido', 'ISR retenido', 'dinero'),
    columna('pagado', 'Pagado a la SAT', 'dinero'),
    columna('fechaDePago', 'Fecha del pago', 'fecha'),
  ],
  sumar: ['retenido', 'pagado'],
  notas: [
    NOTA_DE_ALCANCE,
    'El mes se cuenta como lo decide la empresa en planilla.isr.mes_de_retencion (por omisión, la fecha de pago de la planilla).',
    'El pago a la SAT es de toda la empresa; si usted ve solo una parte, lo retenido puede salir menor que lo pagado.',
  ],
  leer: async (fuentes, operador, filtro) =>
    fuentes.consultas.isrRetenidoPorMes(filtro, await fuentes.politicaDelIsr.criterio(operador)),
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
