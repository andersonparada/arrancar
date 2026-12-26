import { describe, expect, it } from 'vitest';
import * as edicion from './edicion-del-dia';
import * as horarios from './horario-del-dia';
import { pantallaDePrueba } from './pantalla-de-prueba.soporte';
import type { HorarioDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';

const corto: HorarioDeLaPantalla = { modo: 'corto', horas: '4.00', puedeResponder: true };

function diaCorto() {
  const dia = edicion.diaPropuesto({ ...pantallaDePrueba(), horario: corto });
  return { dia, ana: dia.personas[0]! };
}

describe('las horas escritas al cambiar cuántas es el día', () => {
  it('las 4 horas de una labor por hora no se cambian solas, pero se avisa', () => {
    const { dia, ana } = diaCorto();
    const tarjeta = dia.tarjetas[0]!;
    tarjeta.renglones = [{ ref: ana.ref, parte: null, cantidad: '', horas: '4' }];

    horarios.usarDiaCompleto(dia);

    expect(tarjeta.renglones[0]!.horas).toBe('4');
    expect(dia.avisoDeHoras).toContain('en la labor por hora de ana: el día ahora es de 8 horas');
  });

  it('al pasar de 4 a 6 horas descuenta 2 de las de más; al volver a 4 quedan las escritas', () => {
    const { dia, ana } = diaCorto();
    ana.horasExtra = '3';

    horarios.usarHorario(dia, '6');
    expect(ana.horasExtra).toBe('1');

    horarios.usarHorario(dia, '4');
    expect(ana.horasExtra).toBe('3');
    expect(dia.avisoDeHoras).toBeUndefined();
  });

  it('un toque equivocado que descuenta todo no borra las horas al corregirlo', () => {
    const { dia, ana } = diaCorto();
    ana.horasExtra = '2';

    horarios.usarHorario(dia, '6');
    expect(ana.horasExtra).toBe('');
    expect(dia.avisoDeHoras).toContain('se descontaron las que ya caben en las 6 horas');
    horarios.usarHorario(dia, '4');
    expect(ana.horasExtra).toBe('2');

    horarios.usarDiaCompleto(dia);
    horarios.usarHorario(dia, '4');
    expect(ana.horasExtra).toBe('2');
  });

  it('las escritas sobre un día más largo se conservan al acortarlo y se pide revisarlas', () => {
    const { dia, ana } = diaCorto();
    horarios.usarDiaCompleto(dia);
    ana.horasExtra = '2';

    horarios.usarHorario(dia, '4');

    expect(ana.horasExtra).toBe('2');
    expect(dia.avisoDeHoras).toContain('ese día ahora son 4 horas');
  });

  it('lo que se vuelve a escribir en la casilla, o se quita con la falta, ya no se recupera', () => {
    const { dia, ana } = diaCorto();
    ana.horasExtra = '2';
    horarios.usarHorario(dia, '6');

    edicion.escribirHorasExtra(ana, '1');
    horarios.usarHorario(dia, '4');
    expect(ana.horasExtra).toBe('1');

    edicion.marcar(dia, ana, 'falto');
    edicion.marcar(dia, ana, 'presente');
    horarios.usarDiaCompleto(dia);
    expect(ana.horasExtra).toBe('');
  });

  it('sin horas escritas no hay nada que revisar', () => {
    const { dia } = diaCorto();

    horarios.usarDiaCompleto(dia);

    expect(dia.avisoDeHoras).toBeUndefined();
  });
});
