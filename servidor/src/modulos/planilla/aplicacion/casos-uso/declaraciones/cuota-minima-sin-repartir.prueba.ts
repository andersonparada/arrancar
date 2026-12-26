import { describe, expect, it } from 'vitest';
import { ConsultarCuotaMinimaSinRepartir } from './cuota-minima-sin-repartir.js';
import { entornoDeDeclaraciones, operador } from './dobles-de-declaraciones.soporte.js';

const periodo = { desde: '2026-03-01', hasta: '2026-03-31' };

function consultar({ ajuste, verMontos }: { ajuste: number; verMontos: boolean }) {
  const { dependencias } = entornoDeDeclaraciones({});
  const consultas = {
    ...dependencias.consultas,
    veLaEmpresaEntera: async () => true,
    ajusteDeProduccionEntre: async () => ajuste,
  };
  const montos = { puedeVer: async () => verMontos };
  return new ConsultarCuotaMinimaSinRepartir({ ...dependencias, consultas, montos }).ejecutar(operador, periodo);
}

describe('la cuota mínima sin repartir que Planilla responde a Cultivos', () => {
  it('da el monto a quien puede ver los montos de Planilla', async () => {
    expect(await consultar({ ajuste: 36560, verMontos: true })).toEqual({ montoCentavos: 36560 });
  });

  it('sin ese permiso dice que falta repartir, sin la cifra', async () => {
    expect(await consultar({ ajuste: 36560, verMontos: false })).toEqual({ montoCentavos: null });
  });

  it('sin nada que repartir responde cero a cualquiera', async () => {
    expect(await consultar({ ajuste: 0, verMontos: false })).toEqual({ montoCentavos: 0 });
  });
});
