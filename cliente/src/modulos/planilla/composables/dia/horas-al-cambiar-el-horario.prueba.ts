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

  it('al pasar de 4 a 6 horas descuenta 2 de las de más; al acortar no sube nada y pide revisar', () => {
    const { dia, ana } = diaCorto();
    ana.horasExtra = '3';

    horarios.usarHorario(dia, '6');
    expect(ana.horasExtra).toBe('1');

    horarios.usarHorario(dia, '4');
    expect(ana.horasExtra).toBe('1');
    expect(dia.avisoDeHoras).toContain('ese día ahora son 4 horas');
  });

  it('sin horas escritas no hay nada que revisar', () => {
    const { dia } = diaCorto();

    horarios.usarDiaCompleto(dia);

    expect(dia.avisoDeHoras).toBeUndefined();
  });
});
