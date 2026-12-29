import { describe, expect, it } from 'vitest';
import { PeriodoAnteriorAlInicio } from './errores-de-cierre.js';
import { faltantesDelEjercicio, type SituacionDelEjercicio } from './faltantes-del-ejercicio.js';

const cerrados = (ejercicio: number, hasta = 12) =>
  Array.from({ length: hasta }, (_, i) => ({ ejercicio, mes: i + 1, estado: 'cerrado' as const }));

const situacion = (cambios: Partial<SituacionDelEjercicio> = {}): SituacionDelEjercicio => ({
  ejercicio: 2026,
  fechaDeInicio: '2026-01-01',
  hoy: '2027-03-20',
  periodos: cerrados(2026),
  aperturaArmada: true,
  partidasDelCierreSinContabilizar: 0,
  problemasDeEnlaces: [],
  ...cambios,
});

const codigos = (datos: SituacionDelEjercicio) => faltantesDelEjercicio(datos).map(({ codigo }) => codigo);

describe('lo que falta para cerrar un año', () => {
  it('con todo en orden no falta nada', () => {
    expect(codigos(situacion())).toEqual([]);
  });

  it('dice en orden que el año no terminó, los meses abiertos, la apertura, los borradores y los enlaces', () => {
    const datos = situacion({
      hoy: '2026-12-31',
      periodos: cerrados(2026, 10),
      aperturaArmada: false,
      partidasDelCierreSinContabilizar: 2,
      problemasDeEnlaces: ['Falta la cuenta'],
    });

    expect(codigos(datos)).toEqual([
      'ejercicio_sin_terminar',
      'meses_sin_cerrar',
      'apertura_sin_armar_para_cerrar',
      'partidas_del_cierre_sin_contabilizar',
      'faltan_enlaces_del_cierre',
    ]);
  });

  it('el año anterior se cierra primero', () => {
    const datos = situacion({ ejercicio: 2027, hoy: '2028-01-05', periodos: [...cerrados(2026), ...cerrados(2027)] });

    expect(codigos(datos)).toEqual(['ejercicio_anterior_sin_cerrar']);
  });

  it('un año ya cerrado no dice nada más', () => {
    const periodos = [{ ejercicio: 2026, mes: 13, estado: 'cerrado' as const }];

    expect(codigos(situacion({ periodos, aperturaArmada: false }))).toEqual(['ejercicio_ya_cerrado']);
  });

  it('un año anterior a la contabilidad se rechaza', () => {
    expect(() => faltantesDelEjercicio(situacion({ ejercicio: 2025 }))).toThrow(PeriodoAnteriorAlInicio);
  });
});
