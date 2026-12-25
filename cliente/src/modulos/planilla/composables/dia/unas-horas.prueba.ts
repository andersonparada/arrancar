import { describe, expect, it } from 'vitest';
import * as edicion from './edicion-del-dia';
import { contenidoDelDia } from './envio-del-dia';
import { estadoDe } from './estado-de-la-persona';
import { queImpideGuardar } from './impedimentos-del-dia';
import { pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { porId } from './reglas-del-dia';

function preparar() {
  const pantalla = pantallaDePrueba();
  const dia = edicion.diaPropuesto(pantalla);
  return { dia, formas: porId(pantalla.formas), ana: dia.personas[0]! };
}

describe('«Vino unas horas» y «Hoy no le tocaba»', () => {
  it('pide las horas y el porqué antes de guardar, y manda las horas sin medio día ni extra', () => {
    const { dia, formas, ana } = preparar();
    ana.medioDia = true;
    ana.horasExtra = '2';
    edicion.ponerUnasHoras(dia, ana);
    expect(queImpideGuardar({ dia, formas })).toContain('cuántas horas vino');
    edicion.escribirUnasHoras(dia, ana, String(ana.horasDeJornada));
    expect(queImpideGuardar({ dia, formas })).toContain('Si hizo la jornada');
    edicion.escribirUnasHoras(dia, ana, '5');
    expect(queImpideGuardar({ dia, formas })).toBe('Diga por qué no fue el día entero.');
    dia.causaComun = 'acordado';

    const enviada = contenidoDelDia({ dia, formas }).personas.find((p) => p.ref === ana.ref);

    expect(enviada).toMatchObject({ horas: '5', medioDia: false, horasExtra: null, causaDelDiaIncompleto: 'acordado' });
    expect(estadoDe(ana, 'acordado').texto).toBe('Vino 5 h · así se acordó');
  });

  it('a quien no le tocaba sale de las labores y viaja sin nada más', () => {
    const { dia, formas, ana } = preparar();
    edicion.marcar(dia, ana, 'no_le_tocaba');

    expect(dia.tarjetas[0]!.renglones.map((r) => r.ref)).toEqual(['beto']);
    expect(estadoDe(ana).texto).toBe('No le tocaba');
    const enviada = contenidoDelDia({ dia, formas }).personas.find((p) => p.ref === ana.ref);
    expect(enviada).toMatchObject({ situacion: 'no_le_tocaba', horas: null, medioDia: false });
  });
});
