import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte } from './definicion-de-reporte.js';

/** Equivalente al libro de salarios del MINTRAB (AM 124-2019): una fila por trabajador y período pagado. */
export const libroDeSalarios: DefinicionDeReporte = {
  clave: 'libro-de-salarios',
  titulo: 'Libro de salarios (equivalente)',
  conMontos: true,
  columnas: [
    columna('planilla', 'Planilla'),
    columna('codigo', 'Código'),
    columna('trabajador', 'Trabajador'),
    columna('dpi', 'DPI'),
    columna('puesto', 'Puesto'),
    columna('periodoDesde', 'Del', 'fecha'),
    columna('periodoHasta', 'Al', 'fecha'),
    columna('diasPagados', 'Días pagados'),
    columna('ordinario', 'Salario ordinario', 'dinero'),
    columna('extraordinario', 'Salario extraordinario', 'dinero'),
    columna('bonificacionIncentivo', 'Bonificación incentivo', 'dinero'),
    columna('otrosIngresos', 'Otros ingresos', 'dinero'),
    columna('devengado', 'Devengado', 'dinero'),
    columna('descuentos', 'Descuentos', 'dinero'),
    columna('neto', 'Neto', 'dinero'),
  ],
  sumar: ['ordinario', 'extraordinario', 'bonificacionIncentivo', 'otrosIngresos', 'devengado', 'descuentos', 'neto'],
  notas: [
    NOTA_DE_ALCANCE,
    'Equivalente de trabajo: el formato oficial del libro lo autoriza el MINTRAB y llega en la fase 2.',
  ],
  leer: (fuentes, _operador, filtro) => fuentes.consultas.libroDeSalarios(filtro),
};

/** Base y cuotas del IGSS por trabajador afiliado y mes de seguridad social. */
export const resumenDelIgss: DefinicionDeReporte = {
  clave: 'resumen-del-igss',
  titulo: 'Resumen del IGSS del mes',
  conMontos: true,
  columnas: [
    columna('mes', 'Mes', 'fecha'),
    columna('codigo', 'Código'),
    columna('trabajador', 'Trabajador'),
    columna('afiliacion', 'Número de afiliación'),
    columna('base', 'Base', 'dinero'),
    columna('laboral', 'Cuota laboral', 'dinero'),
    columna('patronal', 'Cuota patronal', 'dinero'),
    columna('irtra', 'IRTRA', 'dinero'),
    columna('intecap', 'INTECAP', 'dinero'),
  ],
  sumar: ['base', 'laboral', 'patronal', 'irtra', 'intecap'],
  notas: [
    NOTA_DE_ALCANCE,
    'Es un resumen para revisar. La declaración del mes, con las cifras de toda la empresa, está en Declaraciones.',
  ],
  leer: (fuentes, _operador, filtro) => fuentes.consultas.resumenDelIgss(filtro),
};

/** Quiénes no tienen DPI, NIT o fecha de nacimiento, desde cuándo y en qué planillas cobraron (§21.5). */
export const datosIncompletos: DefinicionDeReporte = {
  clave: 'datos-incompletos',
  titulo: 'Trabajadores con datos incompletos',
  conMontos: false,
  columnas: [
    columna('codigo', 'Código'),
    columna('trabajador', 'Trabajador'),
    columna('faltan', 'Datos que faltan'),
    columna('incompletoDesde', 'Incompleto desde', 'fecha'),
    columna('planillas', 'Planillas en que cobró'),
    columna('diasPagados', 'Días pagados'),
  ],
  sumar: [],
  notas: ['Los trabajadores activos con datos incompletos; las planillas son las del período pedido.'],
  leer: (fuentes, _operador, filtro) => fuentes.consultas.datosIncompletos(filtro),
};

/** Los sueldos de recibos sin planilla del IGSS no se deducen del ISR (LAT art. 23 f; D22-20). */
export const sueldosNoDeducibles: DefinicionDeReporte = {
  clave: 'sueldos-no-deducibles',
  titulo: 'Sueldos no deducibles por falta de planilla del IGSS',
  conMontos: true,
  columnas: [
    columna('mes', 'Mes', 'fecha'),
    columna('recibos', 'Recibos', 'entero'),
    columna('personas', 'Personas', 'entero'),
    columna('devengado', 'Devengado sin planilla del IGSS', 'dinero'),
  ],
  sumar: ['devengado'],
  notas: [
    NOTA_DE_ALCANCE,
    'Es el ajuste que el contador lleva a la conciliación del ISR (LAT art. 23 f). Cuenta los recibos donde la empresa no cotizó al IGSS.',
  ],
  leer: (fuentes, _operador, filtro) => fuentes.consultas.sueldosNoDeducibles(filtro),
};

/** Lo que la empresa debe revisar o corregir para quedar en regla con las leyes laborales. */
export const contingenciaLaboral: DefinicionDeReporte = {
  clave: 'contingencia-laboral',
  titulo: 'Contingencia laboral',
  conMontos: false,
  columnas: [
    columna('aviso', 'Aviso'),
    columna('trabajador', 'Trabajador'),
    columna('desde', 'Desde', 'fecha'),
    columna('detalle', 'Detalle'),
    columna('monto', 'Monto', 'dinero'),
  ],
  sumar: [],
  notas: [
    NOTA_DE_ALCANCE,
    'Sin el permiso de ver montos, el reporte sale sin cifras. Las cuotas del IGSS son las que se habrían pagado con las tasas vigentes.',
  ],
  leer: (fuentes, _operador, filtro) => fuentes.consultas.contingenciaLaboral(filtro),
};
