import { describe, expect, it } from 'vitest';
import type { Novedad } from '../../servicios/novedades.api';
import { novedadesVigentes, textoDeNovedad } from './texto-de-novedad';

const novedad = (datos: Partial<Novedad>) =>
  ({ estado: 'vigente', fecha: '2026-12-01', trabajadorId: 'a', ...datos }) as Novedad;
const numero = (v: string | null) => `#${v}`;

describe('textoDeNovedad', () => {
  it('dice la clase y su cantidad, o el motivo de la ausencia', () => {
    expect(textoDeNovedad(novedad({ clase: 'horas', cantidad: '2.00' }), numero)).toBe('Horas extra · #2.00');
    expect(textoDeNovedad(novedad({ clase: 'monto', monto: '50.00', cantidad: null }), numero)).toBe(
      'Monto único · #50.00',
    );
    expect(textoDeNovedad(novedad({ clase: 'ausencia', motivoDeAusencia: 'permiso_sin_goce' }), numero)).toBe(
      'Falta · Permiso sin goce de sueldo',
    );
  });

  it('en las horas con recargo de un destajo dice lo producido', () => {
    const horas = novedad({
      clase: 'horas_en_descanso_o_asueto',
      cantidad: '4.00',
      loProducido: { cantidad: '20.00', unidad: 'caja' },
    });
    expect(textoDeNovedad(horas, numero)).toBe('Trabajo en descanso o asueto (horas) · #4.00 · produjo 20 cajas');
  });

  it('un monto oculto por falta de permiso solo dice la clase', () => {
    expect(textoDeNovedad(novedad({ clase: 'monto', monto: null, cantidad: null }), numero)).toBe('Monto único');
  });
});

describe('novedadesVigentes', () => {
  it('quita las anuladas y ordena por fecha y nombre', () => {
    const nombres: Record<string, string> = { a: 'Zoila', b: 'Ana' };
    const lista = novedadesVigentes(
      [
        novedad({ trabajadorId: 'a', fecha: '2026-12-02' }),
        novedad({ trabajadorId: 'a', fecha: '2026-12-01' }),
        novedad({ trabajadorId: 'b', fecha: '2026-12-01' }),
        novedad({ trabajadorId: 'b', estado: 'anulada' }),
      ],
      (id) => nombres[id] ?? '',
    );
    expect(lista.map((n) => `${n.trabajadorId}${n.fecha.slice(-2)}`)).toEqual(['b01', 'a01', 'a02']);
  });
});
