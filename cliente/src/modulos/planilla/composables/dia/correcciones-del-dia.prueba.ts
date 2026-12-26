import { describe, expect, it } from 'vitest';
import { contenidoDeBorrador, diaDelBorrador } from './borrador-del-dia';
import { conCausaComun } from './causa-comun';
import { usarDiaCompleto, usarHorario } from './horario-del-dia';
import { avisoDeCombinacion } from './combinacion-del-dia';
import * as edicion from './edicion-del-dia';
import { rechazosDelDia } from './errores-del-envio';
import { estadoDe } from './estado-de-la-persona';
import { queImpideGuardar } from './impedimentos-del-dia';
import { CORTE, LIMPIA, RIEGO, pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { porId } from './reglas-del-dia';
import { sumasDelDia } from './textos-del-dia';

const formas = porId([CORTE, LIMPIA, RIEGO]);
const propuesta = () => edicion.diaPropuesto(pantallaDePrueba());
const conRiego = (horas: string) => {
  const dia = propuesta();
  edicion.quitarTarjeta(dia, 1);
  const riego = edicion.agregarTarjeta(dia, RIEGO);
  edicion.tocarEnTarjeta(riego, 'ana');
  riego.renglones[0]!.horas = horas;
  return dia;
};

describe('el tope de 24 horas', () => {
  it('dice de quién y en qué labor, y el borrador no lleva esas horas', () => {
    const dia = conRiego('85');
    expect(queImpideGuardar({ dia, formas })).toBe('Las horas de ana en Riego · por hora no pueden pasar de 24.');
    expect(contenidoDeBorrador(dia, formas).tarjetas[0]!.renglones[0]!.horas).toBeNull();
  });

  it('también vale para las horas de más', () => {
    const dia = propuesta();
    dia.personas[1]!.horasExtra = '25';
    expect(queImpideGuardar({ dia, formas })).toBe('Las horas de más de beto no pueden pasar de 24.');
    expect(contenidoDeBorrador(dia, formas).personas[1]!.horasExtra).toBeNull();
  });
});

describe('una labor con total y sin gente', () => {
  const sinGente = () => {
    const dia = propuesta();
    Object.assign(dia.tarjetas[0]!, { modo: 'total_del_grupo', total: '180', renglones: [] });
    return dia;
  };

  it('no deja guardar', () => {
    expect(queImpideGuardar({ dia: sinGente(), formas })).toBe(
      'Diga quiénes hicieron Corte · por caja, o quite la labor.',
    );
  });

  it('se conserva en el borrador con su total', () => {
    const contenido = contenidoDeBorrador(sinGente(), formas);
    const armado = diaDelBorrador(pantallaDePrueba(), contenido);
    expect(armado.tarjetas[0]).toMatchObject({ total: '180', renglones: [] });
  });
});

describe('las sumas de lo guardado', () => {
  it('con «nadie trabajó» no hablan de las labores que quedaron en pantalla', () => {
    const dia = propuesta();
    dia.nadieTrabajo = true;
    expect(sumasDelDia(dia, formas)).toEqual(['Nadie trabajó']);
  });
});

describe('los rechazos en la barra', () => {
  it('dicen de quién o de qué labor son, y los que tienen casilla mandan a la ficha', () => {
    const dia = propuesta();
    const vecindad = { departamentoCodigo: '05', municipioCodigo: '01' };
    edicion.agregarNueva(dia, { nombres: 'Carlos', vecindad, horasDeJornada: 8 });
    const personas = dia.personas.filter((p) => p.situacion !== null);
    const errores = {
      'personas.2.personaNueva.sexo': 'Elija.',
      'personas.2.primerDia': 'Fecha.',
      'personas.1.horasExtra': 'Las horas van de 0.01 a 24.',
      'tarjetas.0.renglones.0.cantidad': 'Mayor que cero.',
      'tarjetas.0.totalDelGrupo': 'Mayor que cero.',
      fecha: 'No puede ser futura.',
    };
    expect(rechazosDelDia(errores, { personas, labores: dia.tarjetas, formas })).toEqual([
      'Carlos: Elija. Revise su ficha, arriba.',
      'Carlos: Fecha. Revise su ficha, arriba.',
      'beto: Las horas van de 0.01 a 24.',
      'ana, Corte · por caja: Mayor que cero.',
      'Corte · por caja: Mayor que cero.',
      'No puede ser futura.',
    ]);
  });
});

describe('la causa del medio día en la fila y en el borrador', () => {
  it('se lee junto al estado', () => {
    const dia = propuesta();
    edicion.alternarMedioDiaParaTodos(dia);
    expect(estadoDe(dia.personas[0]!, 'lluvia').texto).toBe('Medio día · llovió');
  });

  it('al seguir un borrador vuelve a ser la de todos, con la distinta aparte', () => {
    const dia = propuesta();
    edicion.agregarPersona(dia, pantallaDePrueba().personas[2]!);
    edicion.alternarMedioDiaParaTodos(dia);
    dia.causaComun = 'lluvia';
    dia.personas[1]!.causa = 'acordado';
    const armado = diaDelBorrador(pantallaDePrueba(), contenidoDeBorrador(dia, formas));
    expect(armado.causaComun).toBe('lluvia');
    expect(armado.personas.slice(0, 3).map((p) => p.causa)).toEqual([null, 'acordado', null]);
  });
});

describe('el aviso de labores que quizá no quepan en el día', () => {
  const conDosLabores = (otra: typeof CORTE) => {
    const dia = propuesta();
    edicion.tocarEnTarjeta(edicion.agregarTarjeta(dia, otra), 'ana');
    return dia;
  };
  const avisoDeAna = (dia: edicion.DiaEnEdicion) => avisoDeCombinacion(dia, dia.personas[0]!, formas);

  it('día entero con una por tarea y otra por día: no avisa', () => {
    expect(avisoDeAna(conDosLabores(LIMPIA))).toBeNull();
  });

  it('medio día con una por tarea y otra por día: avisa con su nombre y qué hacer', () => {
    const dia = conDosLabores(LIMPIA);
    edicion.ponerMedioDia(dia, dia.personas[0]!, true);
    expect(avisoDeAna(dia)).toContain('ana: No le queda día');
    expect(avisoDeAna(dia)).toContain('avise a la oficina');
  });

  it('dos horas en una labor y el resto a jornal: avisa', () => {
    const dia = conRiego('2');
    edicion.tocarEnTarjeta(edicion.agregarTarjeta(dia, LIMPIA), 'ana');
    expect(avisoDeAna(dia)).toContain('no es medio día ni día entero');
  });

  it('tres labores por día avisa; a quien tiene sueldo no', () => {
    const dia = propuesta();
    edicion.quitarTarjeta(dia, 1);
    for (let i = 0; i < 3; i++) edicion.tocarEnTarjeta(edicion.agregarTarjeta(dia, LIMPIA), 'ana');
    expect(avisoDeAna(dia)).toContain('distinto precio');
    dia.personas[0]!.conSueldo = true;
    expect(avisoDeAna(dia)).toBeNull();
  });
});

describe('al reabrir un día ya contestado', () => {
  it('la causa de una sola persona se queda en su fila: no se vuelve a preguntar para todos', () => {
    const dia = propuesta();
    edicion.alternarMedioDiaParaTodos(dia);
    for (const persona of dia.personas.slice(1)) edicion.ponerMedioDia(dia, persona, false);
    dia.personas[0]!.causa = 'lluvia';
    const armado = diaDelBorrador(pantallaDePrueba(), contenidoDeBorrador(dia, formas));
    expect(armado.causaComun).toBeNull();
    expect(armado.personas[0]!.causa).toBe('lluvia');
  });

  it('en un día corto, «se fue antes» de dos personas sigue siendo de cada quien', () => {
    const dia = propuesta();
    const personas = dia.personas.map((p) => ({ ...p, causa: 'acordado' as const }));
    expect(conCausaComun({ ...dia, personas }, '4.00').causaComun).toBeNull();
    expect(conCausaComun({ ...dia, personas }).causaComun).toBe('acordado');
  });

  it('quien falta por contestar se marca en su fila', () => {
    const dia = propuesta();
    edicion.alternarMedioDiaParaTodos(dia);
    expect(estadoDe(dia.personas[0]!, 'falta').texto).toBe('Medio día · falta el motivo');
  });
});

describe('el borrador y las horas de más escritas', () => {
  const conCuatroDeMas = () => {
    const dia = propuesta();
    usarHorario(dia, '4');
    edicion.escribirHorasExtra(dia.personas[0]!, '4');
    return dia;
  };

  it('se conservan aunque al cambiar el horario ya se hubieran descontado', () => {
    const dia = conCuatroDeMas();
    usarDiaCompleto(dia);
    const vuelta = diaDelBorrador(pantallaDePrueba(), contenidoDeBorrador(dia, formas));
    expect(vuelta.personas[0]!.horasExtra).toBe('');
    usarHorario(vuelta, '4');
    expect(vuelta.personas[0]!.horasExtra).toBe('4');
  });

  it('al seguirlo con otro horario se ajustan y se avisa', () => {
    const contenido = contenidoDeBorrador(conCuatroDeMas(), formas);
    const vuelta = diaDelBorrador(pantallaDePrueba(), { ...contenido, horasDelDiaCorto: null });
    expect(vuelta.personas[0]!.horasExtra).toBe('');
    expect(vuelta.avisoDeHoras).toContain('Revise las horas de más');
  });
});
