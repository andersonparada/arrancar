import { describe, expect, it } from 'vitest';
import * as edicion from './edicion-del-dia';
import { contenidoDelDia } from './envio-del-dia';
import * as horarios from './horario-del-dia';
import { pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { estaIncompleto, porId } from './reglas-del-dia';
import type { HorarioDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';

const SABADO = '2027-01-16';
const corto: HorarioDeLaPantalla = { modo: 'corto', horas: '4.00', puedeResponder: true };
const sinFijar: HorarioDeLaPantalla = { modo: 'se_pregunta', horas: null, puedeResponder: true };

function preparar(horario: HorarioDeLaPantalla) {
  const pantalla = { ...pantallaDePrueba(), fecha: SABADO, horario };
  const dia = edicion.diaPropuesto(pantalla);
  return { dia, formas: porId(pantalla.formas), ana: dia.personas[0]! };
}

describe('el día corto en la pantalla', () => {
  it('con horario fijado abre con todos en «Vino», sin preguntar, y manda sus horas', () => {
    const { dia, formas } = preparar(corto);

    expect(edicion.presentes(dia).every((p) => horarios.esCorta(p) && p.horasDeJornada === 4)).toBe(true);
    expect(edicion.presentes(dia).some((p) => estaIncompleto(dia, p, formas))).toBe(false);
    expect(contenidoDelDia({ dia, formas }).horasDelDiaCorto).toBe('4.00');
    expect(horarios.ofreceElSabado(dia, SABADO, corto)).toBe(false);
  });

  it('quien se fue antes se mide sobre las 4 horas', () => {
    const { dia, formas, ana } = preparar(corto);
    edicion.ponerUnasHoras(dia, ana);
    edicion.escribirUnasHoras(dia, ana, '3');

    expect(estaIncompleto(dia, ana, formas)).toBe(true);
    expect(ana.horasDeJornada).toBe(4);
  });

  it('sin horario fijado pregunta; «Así es nuestro sábado» pone 4 horas a todos y se puede quitar', () => {
    const { dia, formas, ana } = preparar(sinFijar);
    edicion.alternarMedioDiaParaTodos(dia);
    expect(horarios.ofreceElSabado(dia, SABADO, sinFijar)).toBe(true);

    horarios.usarHorario(dia, '4');

    expect(edicion.presentes(dia).some((p) => p.medioDia)).toBe(false);
    expect(contenidoDelDia({ dia, formas }).horasDelDiaCorto).toBe('4');
    horarios.aplicarHorario(dia, null);
    expect(ana.horasDeJornada).toBe(8);
    expect(contenidoDelDia({ dia, formas }).horasDelDiaCorto).toBeUndefined();
  });

  it('quien no puede fijarlo recibe la indicación, y un día anotado sin horario ofrece usarlo', () => {
    const caporal = { ...sinFijar, puedeResponder: false };
    const { dia } = preparar(caporal);

    expect(horarios.debeAvisarALaOficina(dia, SABADO, caporal)).toBe(true);
    expect(horarios.ofreceElSabado(dia, SABADO, caporal)).toBe(false);
    expect(horarios.horarioPorUsar(dia, corto)).toBe('4.00');
    expect(horarios.horarioPorUsar(preparar(corto).dia, corto)).toBeNull();
  });

  it('si ahora rige «todo el día», un día anotado como corto ofrece el día completo', () => {
    const todo: HorarioDeLaPantalla = { modo: 'todo_el_dia', horas: null, puedeResponder: true };
    const { dia, formas, ana } = preparar(corto);
    dia.causaComun = 'horario_normal';
    expect(horarios.sobraElDiaCorto(dia, todo)).toBe(true);
    expect(horarios.sobraElDiaCorto(dia, corto)).toBe(false);

    horarios.usarDiaCompleto(dia);

    expect(ana.horasDeJornada).toBe(8);
    expect(dia.causaComun).toBeNull();
    expect(contenidoDelDia({ dia, formas }).horasDelDiaCorto).toBeUndefined();
    expect(horarios.sobraElDiaCorto(dia, todo)).toBe(false);
  });
});
