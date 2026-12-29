import { describe, expect, it } from 'vitest';
import { avisarDiasEnDescanso } from './avisar-dias-en-descanso.js';
import type { NovedadDto } from './dto/novedad.dto.js';
import type { CondicionDeLaFecha, DescansosDeLaPersona } from './puertos/puertos-de-novedades.js';

const novedad = (clase: NovedadDto['clase'], fecha: string, cantidad = '1') =>
  ({ clase, fecha, cantidad, trabajadorId: 't', parteDelDia: null }) as NovedadDto;

const descansos: Pick<DescansosDeLaPersona, 'descansoDe'> = {
  descansoDe: async (_, fecha) => (fecha === '2026-12-27' ? 'si' : fecha === '2026-12-24' ? 'mas_de_medio_dia' : 'no'),
};

const consultas = {
  condicionDeLaFecha: async (trabajadorId: string) =>
    ({ tipoDePago: trabajadorId === 't' ? 'destajo' : 'jornal' }) as CondicionDeLaFecha,
};

const avisar = async (...novedades: NovedadDto[]) => {
  const para = { descansos, consultas, sinProducir: new Set(['sin-producir']) };
  return (await avisarDiasEnDescanso(para, novedades)).map(({ aviso }) => aviso);
};

describe('días escritos a mano en descanso o asueto', () => {
  it('avisa que se guardó y que la planilla no se aprueba hasta resolverlo, también con unidades', async () => {
    const [dia, unidades] = await avisar(novedad('dias', '2026-12-27'), novedad('unidades', '2026-12-27', '100'));
    expect(dia).toContain('El 27/12/2026');
    expect(dia).toContain('no se aprueba hasta resolverlo');
    expect(unidades).toBe(dia);
  });

  it('en medio asueto avisa del día entero', async () => {
    const [aviso] = await avisar(novedad('dias', '2026-12-24', '1'));
    expect(aviso).toContain('El 24/12/2026');
  });

  it('avisa las unidades de un medio asueto, que pueden tener parte de la tarde (PL-MED)', async () => {
    const [aviso] = await avisar(novedad('unidades', '2026-12-24', '40'));
    expect(aviso).toContain('cuántas unidades fueron de la tarde');
  });

  it('avisa las horas con recargo sin lo producido solo a quien va a destajo', async () => {
    const horas = { ...novedad('horas_en_descanso_o_asueto', '2026-12-27', '8'), id: 'sin-producir' };
    const [aDestajo, aJornal] = await avisar(horas, { ...horas, trabajadorId: 'otra' });
    expect(aDestajo).toContain('sin lo que produjo');
    expect(aJornal).toBeUndefined();
  });

  it('no avisa en un día común, en la mañana del medio asueto ni con otra clase', async () => {
    const avisos = await avisar(
      novedad('dias', '2026-12-28'),
      novedad('dias', '2026-12-24', '0.5'),
      novedad('horas', '2026-12-27'),
    );
    expect(avisos).toEqual([undefined, undefined, undefined]);
  });
});
