/**
 * El caso de QA-15: quincena del 1 al 15 de diciembre de 2026 con asuetos el 8, 9, 11, 13 (domingo) y 14 (medio día), y
 * cuatro personas: a jornal (Ana y Beto), por hora (Hugo) y a destajo (Dino).
 */
import {
  asignadoDe,
  CONDICION_DE_JORNAL,
  entradaDeJornalero,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type {
  AsuetoDeCalculo,
  CondicionDeCalculo,
  EntradaDeCalculo,
  NovedadDeCalculo,
  TramoDeCalculo,
} from './entrada.js';
import { NADA_PAGADO, type YaPagado } from './ya-pagado.js';

export const PRIMERA = { desde: '2026-12-01', hasta: '2026-12-15' };
export const SEGUNDA = { desde: '2026-12-16', hasta: '2026-12-31' };

export const enDiciembre = (dia: number): string => `2026-12-${String(dia).padStart(2, '0')}`;

export const asueto = (dia: number, medioDia = false): AsuetoDeCalculo => ({
  fecha: enDiciembre(dia),
  nombre: 'Asueto',
  medioDia,
  aplicaA: 'todos',
  origen: 'ley',
  concedido: true,
  minimoDiario: null,
});

export const ASUETOS = [asueto(8), asueto(9), asueto(11), asueto(13), asueto(14, true)];

export interface Persona {
  condicion: CondicionDeCalculo;
  /** El día común de una fecha: media jornada con `medio`. */
  dia(fecha: string, medio?: boolean): NovedadDeCalculo;
  /** Las horas con recargo de una fecha (8 h). */
  recargo(fecha: string, horas?: string): NovedadDeCalculo;
}

export const enRecargo = (fecha: string, cantidad = '8.00', precio?: string): NovedadDeCalculo =>
  novedadDe({
    fecha,
    clase: 'horas_en_descanso_o_asueto',
    conceptoId: 'trabajo_en_descanso_o_asueto',
    cantidad,
    ...(precio && { precio }),
  });

const porDias = (condicion: CondicionDeCalculo): Persona => ({
  condicion,
  dia: (fecha, medio = false) => novedadDe({ fecha, cantidad: medio ? '0.50' : '1.00' }),
  recargo: (fecha, horas) => enRecargo(fecha, horas),
});

export const JORNAL = porDias({ ...CONDICION_DE_JORNAL, salarioBase: 12_800 });
export const POR_HORA = porDias({ ...CONDICION_DE_JORNAL, salarioBase: 1_600, unidadDelSalario: 'hora' });

/** 30 cajas de Q6.50 en un día común; 40 en el asueto trabajado. */
export const DESTAJO: Persona = {
  condicion: { ...CONDICION_DE_JORNAL, tipoDePago: 'destajo', salarioBase: null, unidadDelSalario: null },
  dia: (fecha) => novedadDe({ fecha, clase: 'unidades', conceptoId: 'destajo', cantidad: '30.00' }),
  recargo: (fecha) => enRecargo(fecha, '8.00', '32.5000'),
};

const tramos = (periodo: typeof PRIMERA, { condicion }: Persona): TramoDeCalculo[] => [
  tramoDe(periodo, condicion, [asignadoDe('jornal'), asignadoDe('destajo', { valor: '6.50' })]),
];

export interface Quincena {
  persona: Persona;
  periodo?: typeof PRIMERA;
  novedades: NovedadDeCalculo[];
  novedadesPrevias: NovedadDeCalculo[];
  asuetos?: AsuetoDeCalculo[];
  yaPagado?: Partial<YaPagado>;
}

export function entradaDeQuincena(quincena: Quincena): EntradaDeCalculo {
  const { persona, periodo = PRIMERA, yaPagado, asuetos = ASUETOS } = quincena;
  return {
    ...entradaDeJornalero({
      periodo,
      fechaAncla: '2026-01-05',
      tramos: tramos(periodo, persona),
      novedades: quincena.novedades,
      novedadesPrevias: quincena.novedadesPrevias,
      asuetos,
      yaPagado: { ...NADA_PAGADO, ...yaPagado },
    }),
    periodicidad: 'quincenal',
  };
}

export const reciboDeQuincena = (quincena: Quincena) => reciboDe(entradaDeQuincena(quincena));

/** La primera quincena de cada quien: 1 al 5, 7, 10, 12 y 15 comunes, lo suyo del 14 y el recargo en `recargado`. */
export function primeraQuincena(persona: Persona, recargado: number, { manana = true } = {}): Quincena {
  const comunes = [1, 2, 3, 4, 5, 7, 10, 12, 15].map((dia) => persona.dia(enDiciembre(dia)));
  return {
    persona,
    novedades: [
      ...comunes,
      persona.recargo(enDiciembre(recargado)),
      ...(manana ? [persona.dia(enDiciembre(14), true)] : []),
    ],
    novedadesPrevias: [],
  };
}

/** La segunda, con la feria del 20: los días previos son los de la primera. */
export function segundaQuincena(persona: Persona, recargado: number): Quincena {
  const primera = primeraQuincena(persona, recargado);
  return {
    persona,
    periodo: SEGUNDA,
    novedades: [],
    novedadesPrevias: primera.novedades,
    asuetos: [...ASUETOS, asueto(20)],
  };
}
