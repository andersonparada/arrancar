import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Hallazgo, Periodo } from '../servicios/periodos.api';
import {
  agruparPorEjercicio,
  contarHallazgos,
  debeRevisarseDeNuevo,
  detallesDePeriodo,
  hallazgosOrdenados,
  insigniaDePeriodo,
  mesTerminado,
  motivoCompleto,
  motivoPropuesto,
  nombreDelPeriodo,
  puedeReabrirse,
  resultadoDeRegeneracion,
  resumenDeCierre,
  resumenDelReproceso,
  valorDeCifra,
} from './logica-de-cierre';

beforeEach(() => setActivePinia(createPinia()));

const periodo = (ejercicio: number, mes: number, cambios: Partial<Periodo> = {}): Periodo => ({
  ejercicio,
  mes,
  desde: `${ejercicio}-01-01`,
  hasta: `${ejercicio}-01-31`,
  estado: 'cerrado',
  vecesReabierto: 0,
  definitivoPor: null,
  cerradoEn: '2026-02-03T15:00:00.000Z',
  cerradoPor: null,
  motivoDeCierre: null,
  ...cambios,
});

const hallazgo = (nivel: Hallazgo['nivel'], mensaje = 'x'): Hallazgo => ({ codigo: 'c', nivel, mensaje });
const reproceso = { revisados: 0, contabilizados: 0, sinPartida: 0, anterioresAlInicio: 0, conError: 0 };

describe('nombreDelPeriodo', () => {
  it('escribe el mes y el año', () => expect(nombreDelPeriodo({ ejercicio: 2026, mes: 3 })).toBe('Marzo 2026'));
  it('llama al 13 cierre del ejercicio', () =>
    expect(nombreDelPeriodo({ ejercicio: 2026, mes: 13 })).toBe('Cierre del ejercicio 2026'));
});

describe('agruparPorEjercicio', () => {
  it('agrupa por año y pone primero lo más reciente', () => {
    const grupos = agruparPorEjercicio([periodo(2025, 12), periodo(2026, 1), periodo(2026, 2), periodo(2025, 11)]);
    expect(grupos.map((g) => g.ejercicio)).toEqual([2026, 2025]);
    expect(grupos[0]?.periodos.map((p) => p.mes)).toEqual([2, 1]);
    expect(grupos[1]?.periodos.map((p) => p.mes)).toEqual([12, 11]);
  });
});

describe('puedeReabrirse', () => {
  const ultimo = { ejercicio: 2026, mes: 2 };
  it('solo el último cerrado', () => {
    expect(puedeReabrirse(periodo(2026, 2), ultimo)).toBe(true);
    expect(puedeReabrirse(periodo(2026, 1), ultimo)).toBe(false);
  });
  it('nunca uno definitivo ni uno abierto', () => {
    expect(puedeReabrirse(periodo(2026, 2, { estado: 'definitivo', definitivoPor: 'impresion' }), ultimo)).toBe(false);
    expect(puedeReabrirse(periodo(2026, 2, { estado: 'abierto' }), ultimo)).toBe(false);
  });
});

describe('insigniaDePeriodo y detallesDePeriodo', () => {
  it('el abierto sin reaperturas no lleva insignia', () =>
    expect(insigniaDePeriodo(periodo(2026, 1, { estado: 'abierto' }))).toBeUndefined());
  it('un abierto reabierto lo dice', () =>
    expect(insigniaDePeriodo(periodo(2026, 1, { estado: 'abierto', vecesReabierto: 1 }))).toBe('Reabierto'));
  it('cerrado y definitivo', () => {
    expect(insigniaDePeriodo(periodo(2026, 1))).toBe('Cerrado');
    expect(insigniaDePeriodo(periodo(2026, 1, { estado: 'definitivo' }))).toBe('Definitivo');
  });
  it('detalla veces reabierto, definitivo y motivo', () => {
    const detalles = detallesDePeriodo(
      periodo(2026, 1, { vecesReabierto: 2, definitivoPor: 'impresion', motivoDeCierre: 'Se revisó con el contador' }),
    );
    const por = Object.fromEntries(detalles.map((d) => [d.etiqueta, d.valor]));
    expect(por['Reabierto']).toBe('2 veces');
    expect(por['Definitivo por']).toBe('Diario impreso');
    expect(por['Motivo de cierre']).toBe('Se revisó con el contador');
  });
  it('un abierto no muestra fecha de cierre', () =>
    expect(detallesDePeriodo(periodo(2026, 1, { estado: 'abierto' }))).toEqual([]));
});

describe('hallazgos', () => {
  it('los que piden motivo van primero', () => {
    const lista = hallazgosOrdenados([hallazgo('aviso', 'a'), hallazgo('pide_motivo', 'b')]);
    expect(lista.map((h) => h.mensaje)).toEqual(['b', 'a']);
  });
  it('los cuenta por nivel', () =>
    expect(contarHallazgos([hallazgo('aviso'), hallazgo('aviso'), hallazgo('pide_motivo')])).toEqual({
      pidenMotivo: 1,
      avisos: 2,
    }));
  it('el motivo solo es obligatorio si la revisión lo exige', () => {
    expect(motivoCompleto(false, '')).toBe(true);
    expect(motivoCompleto(true, '  ')).toBe(false);
    expect(motivoCompleto(true, 'Ya lo revisé')).toBe(true);
  });
});

describe('textos', () => {
  it('formatea en dinero solo las cifras de total', () => {
    expect(valorDeCifra({ clave: 'partidas_contabilizadas', etiqueta: '', valor: '12' })).toBe('12');
    expect(valorDeCifra({ clave: 'total_debe', etiqueta: '', valor: '1500.5' })).toContain('1,500.50');
  });
  it('resume el reproceso solo si hizo algo', () => {
    expect(resumenDelReproceso(reproceso)).toBe('');
    expect(resumenDelReproceso({ ...reproceso, contabilizados: 1, conError: 2 })).toBe(
      'Al revisar, se contabilizaron 1 hecho pendiente y 2 hechos de este mes o de antes siguen con error.',
    );
  });
  it('lo de meses posteriores no se cuenta con lo del mes, pero se dice', () => {
    expect(resumenDelReproceso({ ...reproceso, conErrorPosteriores: 3 })).toBe(
      'Aparte, 3 hechos de meses posteriores siguen con error: no entran en este cierre; véalos en «Hechos sin partida».',
    );
  });
  it('el resumen de cierre dice qué se guarda y nombra el mes', () => {
    const texto = resumenDeCierre({ ejercicio: 2026, mes: 3 }, [hallazgo('aviso')]);
    expect(texto).toContain('Marzo 2026');
    expect(texto).toContain('número de Diario');
    expect(texto).toContain('hallazgos');
  });
  it('avisa lo que dejó regenerar', () =>
    expect(
      resultadoDeRegeneracion({ ejercicio: 2026, mes: 3, anuladas: 1, reproceso: { ...reproceso, contabilizados: 4 } }),
    ).toBe('Marzo 2026 regenerado: 1 partida automática anulada y 4 hechos contabilizados.'));
});

describe('mesTerminado', () => {
  it('ofrece cerrar solo un mes que ya pasó', () => {
    expect(mesTerminado({ ejercicio: 2026, mes: 11 }, '2026-11-05')).toBe(false);
    expect(mesTerminado({ ejercicio: 2026, mes: 11 }, '2026-11-30')).toBe(false);
    expect(mesTerminado({ ejercicio: 2026, mes: 11 }, '2026-12-01')).toBe(true);
    expect(mesTerminado({ ejercicio: 2026, mes: 12 }, '2027-01-01')).toBe(true);
    expect(mesTerminado({ ejercicio: 2027, mes: 1 }, '2026-12-31')).toBe(false);
    expect(mesTerminado({ ejercicio: 2026, mes: 13 }, '2026-12-31')).toBe(false);
    expect(mesTerminado({ ejercicio: 2026, mes: 13 }, '2027-01-01')).toBe(true);
  });
});

describe('debeRevisarseDeNuevo', () => {
  it('solo vuelve a revisar si lo revisado cambió o falta el motivo', () => {
    expect(debeRevisarseDeNuevo('revision_cambio')).toBe(true);
    expect(debeRevisarseDeNuevo('motivo_de_cierre_requerido')).toBe(true);
    for (const codigo of ['periodo_ya_cerrado', 'mes_anterior_abierto', 'periodo_definitivo', 'mes_sin_terminar'])
      expect(debeRevisarseDeNuevo(codigo)).toBe(false);
    expect(debeRevisarseDeNuevo(undefined)).toBe(false);
  });
});

describe('motivo propuesto', () => {
  it('junta lo que proponen los hallazgos sin repetir', () => {
    const conMotivo = (texto: string) => ({ ...hallazgo('pide_motivo'), motivoPropuesto: texto });

    expect(motivoPropuesto([conMotivo('Uno.'), hallazgo('aviso'), conMotivo('Uno.'), conMotivo('Dos.')])).toBe(
      'Uno. Dos.',
    );
  });

  it('sin propuestas queda vacío', () => {
    expect(motivoPropuesto([hallazgo('aviso')])).toBe('');
  });
});
