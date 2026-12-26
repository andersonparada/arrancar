import { describe, expect, it } from 'vitest';
import { avisoSinIgss, despuesDelNombre } from './avisos-sin-igss';

const persona = (nombre: string, conDpi: boolean, enTramite = false) => ({
  trabajadorId: nombre,
  nombre,
  conDpi,
  enTramite,
});

describe('el aviso de las personas sin IGSS', () => {
  it('sin nadie no dice nada', () => {
    expect(avisoSinIgss([])).toBeNull();
  });

  it('dice cuántas son y separa a quien tiene DPI de quien no', () => {
    const aviso = avisoSinIgss([persona('Ana', true), persona('Beto', false), persona('Carla', true)])!;

    expect(aviso.texto).toBe(
      '3 personas van sin IGSS. La empresa está inscrita y debe reportarlas a todas. Si se accidentan o el IGSS revisa, la empresa puede tener que pagar las cuotas atrasadas y los gastos.',
    );
    expect(aviso.grupos.map((g) => [g.inicio, g.personas.map((p) => p.nombre), g.fin])).toEqual([
      ['Tienen DPI y siguen sin afiliar:', ['Ana', 'Carla'], 'Cambie su afiliación y vuelva a calcular.'],
      ['Le falta el DPI:', ['Beto'], ''],
    ]);
  });

  it('habla de una sola persona y no llama inscrita a la empresa en trámite', () => {
    const { texto } = avisoSinIgss([persona('Ana', false, true)])!;

    expect(texto).toContain('1 persona va sin IGSS. La inscripción de la empresa está en trámite y debe reportarla.');
  });

  it('separa los nombres como en una frase', () => {
    expect([0, 1, 2].map((i) => despuesDelNombre(i, 3))).toEqual([', ', ' y ', '.']);
  });
});
