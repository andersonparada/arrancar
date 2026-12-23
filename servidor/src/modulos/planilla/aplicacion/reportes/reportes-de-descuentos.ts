import type { FilaDeReporte, SeccionDeReporte } from '../dto/reporte.dto.js';
import { columna, NOTA_DE_ALCANCE, notasDeReserva, type DefinicionDeReporte } from './definicion-de-reporte.js';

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

/** Lo perdonado en el período, por el estado en que está; lo anulado va aparte (§37.23, punto 13). */
export const descuentosCondonados: DefinicionDeReporte = {
  clave: 'descuentos-condonados',
  titulo: 'Descuentos condonados',
  conMontos: true,
  columnas: [
    columna('fecha', 'Fecha', 'fecha'),
    columna('trabajador', 'Trabajador'),
    columna('clase', 'Descuento'),
    columna('subtipo', 'De qué es la deuda'),
    columna('tratamiento', 'Tratamiento'),
    columna('autor', 'Condonó'),
    columna('motivo', 'Motivo'),
    columna('estado', 'Estado'),
    columna('aplicado', 'Aplicado', 'dinero'),
    columna('pendiente', 'Pendiente de planilla', 'dinero'),
    columna('fuera', 'Fuera de planilla', 'dinero'),
    columna('monto', 'Total', 'dinero'),
  ],
  sumar: ['aplicado', 'pendiente', 'fuera', 'monto'],
  notas: [NOTA_DE_DESCUENTOS, 'Fuera de planilla no significa sin efecto en IGSS o ISR.'],
  leer: async ({ consultas }, _operador, filtro) => ({
    filas: await consultas.descuentosCondonados(filtro),
    secciones: [seccionDeAnulados(await consultas.anuladosPorError(filtro))],
  }),
};

const seccionSinConstancia = (filas: FilaDeReporte[]): SeccionDeReporte => ({
  clave: 'sin-constancia',
  titulo: 'Anticipos sin constancia de entrega',
  columnas: [
    columna('fecha', 'Entregado el', 'fecha'),
    columna('trabajador', 'Trabajador'),
    columna('vale', 'Vale'),
    columna('monto', 'Monto', 'dinero'),
  ],
  filas,
  notas: ['No se suman: son anticipos anteriores o cargados como saldo, sin firma ni huella en el sistema.'],
});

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
  notas: [NOTA_DE_DESCUENTOS, 'Los reintegros en planilla no salen: los controla la aprobación de la planilla.'],
  leer: async ({ consultas }, _operador, filtro) => ({
    filas: await consultas.registradoYPagadoPorLaMisma(filtro),
    secciones: [seccionSinConstancia(await consultas.anticiposSinConstancia(filtro))],
    notas: notasDeReserva(filtro.verEmbargos),
  }),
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
  leer: async ({ consultas }, _operador, filtro) => ({
    filas: await consultas.reintegrosPorPagar(filtro),
    notas: notasDeReserva(filtro.verEmbargos),
  }),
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
  leer: async ({ consultas }, _operador, filtro) => ({
    filas: await consultas.novedadesDeDescuentosSinTomar(filtro),
    notas: notasDeReserva(filtro.verEmbargos),
  }),
};
