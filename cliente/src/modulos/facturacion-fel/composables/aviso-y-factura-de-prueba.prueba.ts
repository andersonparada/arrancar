import { describe, expect, it } from 'vitest';
import type { AvisoDeFacturas } from '../servicios/solicitudes.api';
import type { Solicitud } from '../servicios/solicitudes.api';
import { fraseDelAviso, fraseDePendientes, seArreglaEnLaConexion } from './aviso-de-facturas';
import { resultadoDeLaPrueba } from './factura-de-prueba';

const aviso = (cambios: Partial<AvisoDeFacturas> = {}): AvisoDeFacturas => ({
  desde: '2026-12-28T15:10:00Z',
  causa: 'credencial',
  pendientes: 0,
  ...cambios,
});

describe('aviso general', () => {
  it('dice desde cuándo y qué revisar', () => {
    expect(fraseDelAviso(aviso(), '28/12/2026 09:10')).toBe(
      'Sus facturas no están saliendo desde el 28/12/2026 09:10. Revise la clave de su certificador.',
    );
    expect(fraseDelAviso(aviso(), '28/12/2026 9:10 a. m.')).toContain('a. m. Revise');
    expect(seArreglaEnLaConexion(aviso())).toBe(true);
    expect(seArreglaEnLaConexion(aviso({ causa: 'demora' }))).toBe(false);
  });

  it('cuenta lo pendiente', () => {
    expect(fraseDePendientes(aviso())).toBeNull();
    expect(fraseDePendientes(aviso({ pendientes: 1 }))).toBe('Hay 1 sin certificar.');
    expect(fraseDePendientes(aviso({ pendientes: 3 }))).toBe('Hay 3 sin certificar.');
  });
});

describe('resultado de la factura de prueba', () => {
  const con = (cambios: object) => resultadoDeLaPrueba(cambios as Solicitud);

  it('espera mientras no contesta', () => {
    expect(resultadoDeLaPrueba(null)).toMatchObject({ terminado: false, tono: 'espera' });
    expect(con({ estado: 'enviando' }).terminado).toBe(false);
  });

  it('dice cómo quedó', () => {
    expect(con({ estado: 'certificada', serie: 'A1', numero: '7' }).mensaje).toContain('serie A1, número 7');
    expect(con({ estado: 'rechazada', motivoDeRechazo: 'NIT' })).toMatchObject({ tono: 'mal' });
    expect(con({ estado: 'en_revision' }).terminado).toBe(true);
  });
});
