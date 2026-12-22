import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte } from './definicion-de-reporte.js';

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
    columna('laboralDescontada', 'Laboral descontada', 'dinero'),
    columna('laboralAsumida', 'Laboral asumida por el patrono', 'dinero'),
    columna('laboral', 'Total laboral', 'dinero'),
    columna('patronal', 'Cuota patronal', 'dinero'),
    columna('irtra', 'IRTRA', 'dinero'),
    columna('intecap', 'INTECAP', 'dinero'),
  ],
  sumar: ['base', 'laboralDescontada', 'laboralAsumida', 'laboral', 'patronal', 'irtra', 'intecap'],
  permisoParaExportar: 'planilla.trabajadores.ver',
  notas: [
    NOTA_DE_ALCANCE,
    'Es un resumen para revisar. La declaración del mes, con las cifras de toda la empresa, está en Declaraciones.',
    'El total laboral es el que se declara y se contabiliza. La cuota laboral que asume el patrono es un gasto no deducible por omisión y no se suma a «Sueldos no deducibles».',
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
  notas: [NOTA_DE_ALCANCE, 'Los trabajadores activos con datos incompletos; las planillas son las del período pedido.'],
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
    'Si la empresa tributa en el Régimen sobre las Utilidades, este monto se suma como gasto no deducible en la conciliación del ISR (LAT art. 23 f). En el Régimen Opcional Simplificado no aplica, pero muestra una contingencia ante el IGSS. No incluye los meses en que la planilla del IGSS se calculó pero no se presentó o no se pagó; revíselos con su contador contra las planillas presentadas.',
  ],
  leer: (fuentes, _operador, filtro) => fuentes.consultas.sueldosNoDeducibles(filtro),
};
