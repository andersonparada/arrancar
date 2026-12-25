import { columna, type DefinicionDeReporte } from './definicion-de-reporte.js';

const PERSONA = [columna('codigo', 'Código'), columna('nombre', 'Nombre')];
const ALCANCE = 'Muestra solo lo de las localidades y los grupos de pago a los que usted tiene acceso.';

export const trabajoPorDia: DefinicionDeReporte = {
  clave: 'trabajo-por-dia',
  titulo: 'Trabajo por día',
  conMontos: false,
  columnas: [
    columna('fecha', 'Fecha', 'fecha'),
    columna('cuadrilla', 'Cuadrilla'),
    ...PERSONA,
    columna('labor', 'Labor'),
    columna('lugar', 'Lugar'),
    columna('forma', 'Se paga'),
    columna('dias', 'Días'),
    columna('horas', 'Horas'),
    columna('horasExtra', 'Horas extra'),
    columna('cantidad', 'Cantidad'),
    columna('unidad', 'Unidad'),
    columna('importe', 'Importe estimado', 'dinero'),
  ],
  sumar: ['importe'],
  sumarCantidades: ['dias', 'horasExtra'],
  notas: [
    ALCANCE,
    '«Días» es lo trabajado: si la lluvia o la empresa cortaron el día, sale la parte trabajada aunque se pague más.',
    '«Sin labor» es la parte del día que ninguna labor cubre: no trae importe, pero a quien tiene jornal sí se le paga. «Horas extra» son las escritas aparte; en una labor por hora, las que pasan de la jornada van dentro de «Horas».',
    'Sale lo anotado en El día de la cuadrilla, sin los días anulados. El importe es el pago directo calculado al anotar: no lleva complementos, séptimo ni bonificación, y queda vacío si falta un precio o una cantidad, o si es un día de descanso o asueto. Lo pagado está en los recibos.',
  ],
  leer: (fuentes, _operador, filtro) => fuentes.dias.trabajoPorDia(filtro),
};

export const complementosPorPersona: DefinicionDeReporte = {
  clave: 'complementos',
  titulo: 'Quién necesitó complemento',
  conMontos: true,
  columnas: [
    columna('fecha', 'Fecha', 'fecha'),
    ...PERSONA,
    columna('complemento', 'Complemento'),
    columna('labores', 'En qué labor'),
    columna('monto', 'Monto', 'dinero'),
    columna('tiempoPerdido', 'De eso, tiempo que cortó la empresa', 'dinero'),
    columna('planilla', 'Planilla'),
  ],
  sumar: ['monto', 'tiempoPerdido'],
  notas: [
    ALCANCE,
    'Sale de las planillas calculadas, aprobadas o pagadas: lo que no se ha calculado todavía no aparece. Sirve para revisar un precio bajo o a quien llega solo unas horas.',
  ],
  leer: (fuentes, _operador, filtro) => fuentes.dias.complementos(filtro),
};
