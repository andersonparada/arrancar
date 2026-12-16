import { describe, expect, it } from 'vitest';
import { armarExistencias, type CorteDeExistencias } from './existencias-del-hato.js';

const corte = (cabezas: number, cambios: Partial<CorteDeExistencias> = {}): CorteDeExistencias => ({
  ...{ localidadId: 'f1', especie: 'bovino', categoria: 'vaca', proposito: 'cria', propiedad: 'propio' },
  ...{ porcentajePropio: null, cabezas },
  ...cambios,
});

const fincas = new Map([
  ['f1', { nombre: 'Finca Uno', tenencia: 'propia' as const }],
  ['f2', { nombre: 'Finca del vecino', tenencia: 'ajena' as const }],
]);

describe('armarExistencias', () => {
  it('suma lo propio en finca ajena al total propio y separa lo que está en sociedad y el ganado de terceros', () => {
    const resultado = armarExistencias({
      fecha: '2026-06-30',
      fincas,
      soloFincasAsignadas: false,
      cortes: [
        corte(4),
        corte(2, { propiedad: 'en_sociedad', porcentajePropio: '60.00' }),
        corte(3, { localidadId: 'f2' }),
        corte(1, { propiedad: 'de_tercero' }),
      ],
    });

    expect(resultado.totales).toEqual({ propias: 7, enSociedad: 2, enFincaAjena: 3, ajenoEnLaFinca: 1 });
    expect(resultado.propias.map((fila) => fila.localidadNombre)).toContain('Finca del vecino');
    expect(resultado.enFincaAjena).toHaveLength(1);
    expect(resultado.enSociedad[0]).toMatchObject({ porcentajePropio: '60.00', localidadNombre: 'Finca Uno' });
    expect(resultado.aviso).toContain('fuera del sistema');
  });

  it('lleva el aviso de alcance cuando solo ve las fincas asignadas', () => {
    const resultado = armarExistencias({ fecha: '2026-06-30', fincas, cortes: [], soloFincasAsignadas: true });

    expect(resultado.soloFincasAsignadas).toBe(true);
    expect(resultado.totales.propias).toBe(0);
  });
});
