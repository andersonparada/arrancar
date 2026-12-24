import { describe, expect, it } from 'vitest';
import * as edicion from './edicion-del-dia';
import { CORTE, LIMPIA, pantallaDePrueba } from './pantalla-de-prueba.soporte';

const refs = (tarjeta: edicion.TarjetaEnEdicion) => tarjeta.renglones.map((r) => r.ref);

describe('la propuesta', () => {
  it('marca presentes a los propuestos, no a los prestados ni a quien ya tiene el día', () => {
    const dia = edicion.diaPropuesto(pantallaDePrueba());
    expect(dia.personas.map((p) => p.situacion)).toEqual(['presente', 'presente', null, null]);
    expect(dia.tarjetas).toHaveLength(1);
    // La labor del último día llega con su gente presente y sin cantidades.
    expect(refs(dia.tarjetas[0]!)).toEqual(['ana', 'beto']);
    expect(dia.tarjetas[0]!.renglones.map((r) => r.cantidad)).toEqual(['', '']);
  });

  it('deja fuera la labor cuya forma ya no existe', () => {
    const pantalla = pantallaDePrueba();
    pantalla.formas = pantalla.formas.filter((f) => f.formaDeLaborId !== CORTE.formaDeLaborId);
    expect(edicion.diaPropuesto(pantalla).tarjetas).toEqual([]);
  });
});

describe('asistencia y labores', () => {
  it('quien falta sale de las labores y pierde medio día y horas', () => {
    const dia = edicion.diaPropuesto(pantallaDePrueba());
    const ana = dia.personas[0]!;
    ana.medioDia = true;
    ana.horasExtra = '2';
    edicion.marcar(dia, ana, 'falto');
    expect(ana).toMatchObject({ situacion: 'falto', medioDia: false, horasExtra: '' });
    expect(refs(dia.tarjetas[0]!)).toEqual(['beto']);
  });

  it('un toque agrega y el siguiente quita; «todos los que quedan» toma a quien no tiene labor', () => {
    const dia = edicion.diaPropuesto(pantallaDePrueba());
    const limpia = edicion.agregarTarjeta(dia, LIMPIA);
    edicion.tocarEnTarjeta(limpia, 'ana');
    edicion.tocarEnTarjeta(limpia, 'ana');
    expect(refs(limpia)).toEqual([]);
    edicion.tocarEnTarjeta(dia.tarjetas[0]!, 'beto');
    edicion.agregarLosQueQuedan(dia, limpia);
    expect(refs(limpia)).toEqual(['beto']);
    expect(limpia.clave).toBe(2);
  });

  it('agrega una persona nueva con la vecindad de la finca y sin declarar mayoría de edad', () => {
    const dia = edicion.diaPropuesto(pantallaDePrueba());
    const vecindad = { departamentoCodigo: '05', municipioCodigo: '01' };
    edicion.agregarNueva(dia, { nombres: 'Carlos', vecindad, horasDeJornada: 8 });
    const nueva = dia.personas.at(-1)!;
    expect(nueva).toMatchObject({ ref: 'nueva-1', situacion: 'presente', trabajadorId: null });
    expect(nueva.nueva).toMatchObject({ ...vecindad, nombres: 'Carlos', declaraMayoriaDeEdad: false });
    edicion.quitarPersona(dia, 'nueva-1');
    expect(dia.personas).toHaveLength(4);
  });

  it('«medio día para todos» se deshace con la misma pulsación', () => {
    const dia = edicion.diaPropuesto(pantallaDePrueba());
    edicion.alternarMedioDiaParaTodos(dia);
    expect(edicion.todosDeMedioDia(dia)).toBe(true);
    edicion.alternarMedioDiaParaTodos(dia);
    expect(dia.personas.map((p) => p.medioDia)).toEqual([false, false, false, false]);
  });
});
