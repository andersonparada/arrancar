import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { UsoConFechasInvertidas, UsoInvalido, UsoOtroSinDetalle } from './errores-de-uso.js';
import { Uso, type DatosDeUso } from './uso.js';

const contexto = { empresaId: Identificador.nuevo<'Empresa'>(), parcelaId: randomUUID() };

const datos = (cambios: Partial<DatosDeUso> = {}): DatosDeUso => ({
  uso: 'pastoreo',
  detalle: null,
  desde: '2026-01-01',
  hasta: null,
  licenciaInab: null,
  observaciones: null,
  ...cambios,
});

describe('Uso', () => {
  it('abre un período vigente y recorta los textos', () => {
    const uso = Uso.abrir(contexto, datos({ detalle: '  Pasto estrella ', observaciones: '   ' }));

    expect(uso.instantanea()).toMatchObject({ detalle: 'Pasto estrella', observaciones: null, hasta: null });
  });

  it('«otro» exige el detalle', () => {
    expect(() => Uso.abrir(contexto, datos({ uso: 'otro' }))).toThrow(UsoOtroSinDetalle);
    expect(() => Uso.abrir(contexto, datos({ uso: 'otro', detalle: ' ' }))).toThrow(UsoOtroSinDetalle);
    expect(Uso.abrir(contexto, datos({ uso: 'otro', detalle: 'Apiario' })).instantanea().detalle).toBe('Apiario');
  });

  it('no admite un período que termina antes de empezar ni fechas que no existen', () => {
    expect(() => Uso.abrir(contexto, datos({ hasta: '2025-12-31' }))).toThrow(UsoConFechasInvertidas);
    expect(() => Uso.abrir(contexto, datos({ desde: '2026-02-30x' }))).toThrow(UsoInvalido);
    expect(() => Uso.abrir(contexto, datos({ uso: 'volcan' as never }))).toThrow(UsoInvalido);
  });

  it('un período de un solo día es válido', () => {
    expect(Uso.abrir(contexto, datos({ hasta: '2026-01-01' })).instantanea().hasta).toBe('2026-01-01');
  });

  it('cierra con una fecha que no sea anterior al inicio', () => {
    const uso = Uso.abrir(contexto, datos());

    expect(() => uso.cerrar('2025-12-31')).toThrow(UsoConFechasInvertidas);
    uso.cerrar('2026-06-30');
    expect(uso.instantanea().hasta).toBe('2026-06-30');
  });
});
