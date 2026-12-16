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
    columna('laboral', 'Cuota laboral', 'dinero'),
    columna('patronal', 'Cuota patronal', 'dinero'),
    columna('irtra', 'IRTRA', 'dinero'),
    columna('intecap', 'INTECAP', 'dinero'),
  ],
  sumar: ['base', 'laboral', 'patronal', 'irtra', 'intecap'],
  permisoParaExportar: 'planilla.trabajadores.ver',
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
    'Es el ajuste que el contador lleva a la conciliación del ISR (LAT art. 23 f). Cuenta los recibos donde la empresa no cotizó al IGSS.',
  ],
  leer: (fuentes, _operador, filtro) => fuentes.consultas.sueldosNoDeducibles(filtro),
};
