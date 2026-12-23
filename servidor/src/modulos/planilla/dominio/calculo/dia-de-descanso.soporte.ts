import {
  CONDICION_DE_JORNAL,
  SEMANA,
  asignadoDe,
  entradaDeJornalero,
  novedadDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { AsuetoDeCalculo, CondicionDeCalculo, EntradaDeCalculo, NovedadDeCalculo } from './entrada.js';

/** Las cifras de `diseno-dia-de-la-cuadrilla.md` §24: jornal de Q126.36, semana de 6 días que empieza en lunes. */
export const JORNAL_2027: CondicionDeCalculo = { ...CONDICION_DE_JORNAL, salarioBase: 12_636 };

export const asuetoDe = (fecha: string, cambios: Partial<AsuetoDeCalculo> = {}): AsuetoDeCalculo => ({
  fecha,
  nombre: 'Asueto de prueba',
  medioDia: false,
  aplicaA: 'todos',
  origen: 'ley',
  ...cambios,
});

/** Un día de jornal en cada fecha. */
export const diasEn = (...fechas: string[]): NovedadDeCalculo[] => fechas.map((fecha) => novedadDe({ fecha }));

export const marzo = (...dias: number[]): NovedadDeCalculo[] =>
  diasEn(...dias.map((dia) => `2026-03-${String(dia).padStart(2, '0')}`));

export const permisoEn = (fecha: string, cantidad = '1.00'): NovedadDeCalculo =>
  novedadDe({ fecha, clase: 'ausencia', motivoDeAusencia: 'permiso_con_goce', conceptoId: null, cantidad });

/** La semana del 2 al 8 de marzo con la anterior trabajada completa, para que el promedio del asueto sea el jornal. */
export const semanaDeMarzo = (cambios: Partial<EntradaDeCalculo> = {}): EntradaDeCalculo =>
  entradaDeJornalero({
    tramos: [tramoDe(SEMANA, JORNAL_2027, [asignadoDe('jornal')])],
    novedadesPrevias: diasEn('2026-02-23', '2026-02-24', '2026-02-25', '2026-02-26', '2026-02-27', '2026-02-28'),
    ...cambios,
  });
