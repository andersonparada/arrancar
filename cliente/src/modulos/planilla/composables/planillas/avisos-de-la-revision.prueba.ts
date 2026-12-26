import { describe, expect, it } from 'vitest';
import type { RevisionDeLaPlanilla } from '../../servicios/revision.api';
import { avisosDeDias, textoDeLabores, textoDeLocalidad } from './avisos-de-la-revision';

const persona = (nombre: string, fechas: string[], tipoDePago = 'jornal') => ({
  ...{ trabajadorId: nombre, nombre, cuadrillaId: 'c1', tipoDePago, fechas },
});

const revision = (personas: ReturnType<typeof persona>[]): RevisionDeLaPlanilla => ({
  diasSinAnotar: {
    cuadrillas: [{ cuadrillaId: 'c1', nombre: 'Cuadrilla de Mario', fechas: ['2026-12-23', '2026-12-26'] }],
    personas,
  },
  exigeMotivoDeDias: true,
  laboresSinDestino: [],
  localidadesSinDepartamento: [],
});

describe('los avisos antes de aprobar', () => {
  it('dice los días de la cuadrilla y no los repite en cada persona', () => {
    const avisos = avisosDeDias(revision([persona('Pedro', ['2026-12-23', '2026-12-24', '2026-12-26'])]));

    expect(avisos.map((a) => a.texto)).toEqual([
      'Cuadrilla de Mario: nada anotado el miércoles 23 y el sábado 26.',
      'Pedro no tiene nada anotado el jueves 24. Ese día no se le está pagando.',
    ]);
    expect(avisos[1]!.fecha).toBe('2026-12-24');
  });

  it('al de sueldo mixto le dice que se está pagando completo', () => {
    const [, aviso] = avisosDeDias(revision([persona('Ana', ['2026-12-23', '2026-12-26'], 'mixto')]));

    expect(aviso!.texto).toBe(
      'Ana tiene 2 días sin trabajo ni ausencia anotados. Su sueldo se está pagando completo: si faltó, registre la ausencia.',
    );
  });

  it('nombra las labores que no van a ninguna siembra y la localidad que detiene', () => {
    expect(textoDeLabores([])).toBeNull();
    expect(textoDeLabores(['Chapeo', 'Corte'])).toBe(
      'Chapeo y Corte no van a ninguna siembra: su costo no llegará al cultivo.',
    );
    expect(textoDeLocalidad({ nombre: 'La Vega', personas: 3 })).toContain('le toca a 3 personas');
  });
});
