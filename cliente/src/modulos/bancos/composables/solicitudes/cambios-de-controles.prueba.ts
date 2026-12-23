import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CambioDeControl } from '../../servicios/solicitudes.api';
import { cambioLegible, resumenDeCambios, textoDelControl } from './cambios-de-controles';

const cambio: CambioDeControl = {
  clave: 'bancos.aprobaciones.cheques',
  valorAnterior: true,
  valorVigente: false,
  motivo: 'El gerente está de viaje',
  usuarioNombre: 'Ana López',
  cambiadoEn: '2026-12-23T15:00:00.000Z',
};

describe('cambios de los controles de aprobación', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('escribe cada valor como se lee', () => {
    expect(textoDelControl(true)).toBe('Encendida');
    expect(textoDelControl(false)).toBe('Apagada');
    expect(textoDelControl('semana')).toBe('Por semana');
    expect(textoDelControl([{ desde: '5000.00', aprobadores: 2 }])).toContain('2 aprobadores');
    expect(textoDelControl(null)).toBe('—');
  });

  it('nombra el control y marca el que quedó desactivado', () => {
    const legible = cambioLegible(cambio);
    expect(legible).toMatchObject({ nombre: 'Aprobación de cheques', antes: 'Encendida', ahora: 'Apagada' });
    expect(legible.desactivado).toBe(true);
    expect(legible.quien).toContain('Ana López');
    expect(cambioLegible({ ...cambio, clave: 'bancos.aprobaciones.acumular_por', valorVigente: 'no' })).toMatchObject({
      ahora: 'Sin sumar',
      desactivado: true,
    });
  });

  it('el resumen avisa primero de lo desactivado y, si no hay, del último cambio', () => {
    const encendido = cambioLegible({ ...cambio, valorVigente: true });
    expect(resumenDeCambios([encendido, cambioLegible(cambio)])).toBe(
      'Controles de aprobación desactivados: Aprobación de cheques',
    );
    expect(resumenDeCambios([encendido])).toContain('Último cambio en los controles: Aprobación de cheques');
    expect(resumenDeCambios([])).toBe('');
  });
});
