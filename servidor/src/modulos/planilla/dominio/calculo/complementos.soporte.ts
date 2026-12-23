import {
  CONDICION_DE_JORNAL,
  SEMANA,
  asignadoDe,
  entradaDeJornalero,
  novedadDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { CondicionDeCalculo, ConfiguracionDeCalculo, EntradaDeCalculo, NovedadDeCalculo } from './entrada.js';

/** El mínimo agrícola diario del resto del país, en centavos (PL-DIA §17). */
export const MINIMO_2026 = 11_921;
export const MINIMO_2027 = 12_636;

export const DIAS = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07'];
export const LUNES = '2026-03-02';

export const DESTAJO_PURO: CondicionDeCalculo = {
  ...CONDICION_DE_JORNAL,
  tipoDePago: 'destajo',
  salarioBase: null,
  unidadDelSalario: null,
};

export const jornalDe = (salarioBase: number): CondicionDeCalculo => ({ ...CONDICION_DE_JORNAL, salarioBase });

type Cambios = Partial<NovedadDeCalculo> & { fecha: string };

/** Una tarea de una unidad al precio dado, con el mínimo de 2027 salvo que se diga. */
export const tarea = (precio: string, cambios: Cambios) =>
  novedadDe({ clase: 'unidades', conceptoId: 'destajo', precio, minimoDiario: MINIMO_2027, ...cambios });

export const horas = (cantidad: string, cambios: Cambios & { precio: string }) =>
  novedadDe({
    clase: 'horas_ordinarias',
    conceptoId: 'hora_ordinaria',
    cantidad,
    minimoDiario: MINIMO_2027,
    ...cambios,
  });

export const dia = (cambios: Cambios) => novedadDe({ minimoDiario: MINIMO_2027, ...cambios });

export interface Caso {
  novedades: NovedadDeCalculo[];
  condicion?: CondicionDeCalculo;
  reglas?: Partial<Pick<ConfiguracionDeCalculo, 'complementoAlMinimo' | 'pisoDelJornal'>>;
  cambios?: Partial<EntradaDeCalculo>;
}

/** Una semana de un jornalero con el complemento encendido (`todos`) y el piso del jornal. */
export function entradaDelCaso({ novedades, condicion = DESTAJO_PURO, reglas, cambios }: Caso): EntradaDeCalculo {
  const periodo = cambios?.periodo ?? SEMANA;
  const entrada = entradaDeJornalero({
    tramos: [tramoDe(periodo, condicion, [asignadoDe('destajo', { valor: '99.00' })])],
    novedades,
    ...cambios,
  });
  const configuracion = { ...entrada.configuracion, complementoAlMinimo: 'todos' as const, ...reglas };
  return { ...entrada, configuracion };
}
