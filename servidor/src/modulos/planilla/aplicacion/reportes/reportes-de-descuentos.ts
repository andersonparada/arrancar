import type { FilaDeReporte, SeccionDeReporte } from '../dto/reporte.dto.js';
import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte } from './definicion-de-reporte.js';

const NOTA_DE_DESCUENTOS = 'Muestra solo lo de las localidades y los grupos de pago a los que usted tiene acceso.';

const COLUMNAS_DE_ANULADOS = [
  columna('fecha', 'Anulado el', 'fecha'),
  columna('trabajador', 'Trabajador'),
  columna('que', 'Qué se anuló'),
  columna('monto', 'Monto', 'dinero'),
  columna('constancia', 'Constancia'),
  columna('motivo', 'Motivo'),
];

const seccionDeAnulados = (filas: FilaDeReporte[]): SeccionDeReporte => ({
  clave: 'anulados',
  titulo: 'Condonaciones anuladas y descuentos anulados por error',
  columnas: COLUMNAS_DE_ANULADOS,
  filas,
  notas: ['No se suman: no se perdonó ni se entregó ese dinero.'],
});

/** Lo perdonado en el período: aplicado en planillas aprobadas más lo pendiente; lo anulado va aparte (§37.20 I). */
export const descuentosCondonados: DefinicionDeReporte = {
  clave: 'descuentos-condonados',
  titulo: 'Descuentos condonados',
  conMontos: true,
  columnas: [
    columna('fecha', 'Fecha', 'fecha'),
    columna('trabajador', 'Trabajador'),
    columna('clase', 'Descuento'),
    columna('motivo', 'Motivo'),
    columna('planilla', 'Planilla'),
    columna('aplicado', 'Aplicado', 'dinero'),
    columna('pendiente', 'Sin planilla', 'dinero'),
    columna('monto', 'Total', 'dinero'),
  ],
  sumar: ['aplicado', 'pendiente', 'monto'],
  notas: [NOTA_DE_DESCUENTOS],
  leer: async ({ consultas }, _operador, filtro) => ({
    filas: await consultas.descuentosCondonados(filtro),
    secciones: [seccionDeAnulados(await consultas.anuladosPorError(filtro))],
  }),
};

export const registradoYPagadoPorLaMisma: DefinicionDeReporte = {
  clave: 'registrado-y-pagado-por-la-misma-persona',
  titulo: 'Registrado y pagado por la misma persona',
  conMontos: true,
  columnas: [
    columna('fecha', 'Fecha', 'fecha'),
    columna('usuario', 'Usuario'),
    columna('que', 'Qué hizo'),
    columna('trabajador', 'Trabajador'),
    columna('monto', 'Monto', 'dinero'),
  ],
  sumar: ['monto'],
  notas: [NOTA_DE_DESCUENTOS],
  leer: ({ consultas }, _operador, filtro) => consultas.registradoYPagadoPorLaMisma(filtro),
};

/** Con `planilla.anticipos.dias_por_pagar_para_avisar`, marca los que ya esperan demasiado. */
export const anticiposPorPagar: DefinicionDeReporte = {
  clave: 'anticipos-por-pagar',
  titulo: 'Anticipos por pagar',
  conMontos: true,
  columnas: [
    columna('fecha', 'Registrado el', 'fecha'),
    columna('trabajador', 'Trabajador'),
    columna('retiro', 'Asignado al retiro'),
    columna('dias', 'Días', 'entero'),
    columna('monto', 'Monto', 'dinero'),
    columna('aviso', 'Aviso'),
  ],
  sumar: ['monto'],
  notas: [NOTA_DE_DESCUENTOS, 'Un anticipo por pagar no lleva partida: el dinero todavía no salió.'],
  leer: async (fuentes, operador, filtro) => {
    const plazo = await fuentes.politicaDeAnticipos.diasPorPagarParaAvisar(operador);
    const filas = await fuentes.consultas.anticiposPorPagar(filtro);
    return filas.map((fila) => ({ ...fila, aviso: Number(fila['dias']) >= plazo ? 'Pasó el plazo para pagarlo' : '' }));
  },
};

export const reintegrosPorPagar: DefinicionDeReporte = {
  clave: 'reintegros-por-pagar',
  titulo: 'Reintegros por pagar',
  conMontos: true,
  columnas: [
    columna('fecha', 'Registrado el', 'fecha'),
    columna('trabajador', 'Trabajador'),
    columna('motivo', 'Motivo'),
    columna('dias', 'Días', 'entero'),
    columna('monto', 'Monto', 'dinero'),
  ],
  sumar: ['monto'],
  notas: [NOTA_DE_DESCUENTOS, 'Es deuda del patrono con la persona.'],
  leer: ({ consultas }, _operador, filtro) => consultas.reintegrosPorPagar(filtro),
};

export const novedadesDeDescuentosSinTomar: DefinicionDeReporte = {
  clave: 'novedades-de-descuentos-sin-tomar',
  titulo: 'Novedades de descuentos sin tomar, con la relación terminada',
  conMontos: true,
  columnas: [
    columna('fecha', 'Fecha', 'fecha'),
    columna('trabajador', 'Trabajador'),
    columna('concepto', 'Concepto'),
    columna('monto', 'Monto', 'dinero'),
  ],
  sumar: ['monto'],
  notas: [NOTA_DE_ALCANCE, 'Son de personas sin relación laboral abierta: ninguna planilla ordinaria las tomará.'],
  leer: ({ consultas }, _operador, filtro) => consultas.novedadesDeDescuentosSinTomar(filtro),
};
