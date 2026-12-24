import { describe, expect, it } from 'vitest';
import { contenidoDeBorrador, diaDelBorrador } from './borrador-del-dia';
import * as edicion from './edicion-del-dia';
import { contenidoDelDia } from './envio-del-dia';
import { erroresDeLasNuevasDelDia } from './errores-del-envio';
import { queImpideGuardar } from './impedimentos-del-dia';
import { estaIncompleto, porId } from './reglas-del-dia';
import { CORTE, LIMPIA, RIEGO, pantallaDePrueba } from './pantalla-de-prueba.soporte';

const formas = porId([CORTE, LIMPIA, RIEGO]);
const propuesta = () => edicion.diaPropuesto(pantallaDePrueba());
const conNueva = () => {
  const dia = propuesta();
  const vecindad = { departamentoCodigo: '05', municipioCodigo: '01' };
  edicion.agregarNueva(dia, { nombres: 'Carlos', vecindad, horasDeJornada: 8 });
  return dia;
};

describe('lo que se manda al guardar', () => {
  it('no manda a los prestados sin marcar y deja en blanco la cantidad que no se escribió', () => {
    const dia = propuesta();
    dia.tarjetas[0]!.renglones[0]!.cantidad = '12,5';
    const contenido = contenidoDelDia({ dia, formas });
    expect(contenido.personas.map((p) => p.ref)).toEqual(['ana', 'beto']);
    expect(contenido.tarjetas[0]!.renglones.map((r) => r.cantidad)).toEqual(['12.5', null]);
    expect(contenido.tarjetas[0]).toMatchObject({ modoDeCantidad: 'por_persona', totalDelGrupo: null, orden: 1 });
  });

  it('con «Total del grupo» no va la cantidad de cada quien', () => {
    const dia = propuesta();
    Object.assign(dia.tarjetas[0]!, { modo: 'total_del_grupo', total: '180' });
    dia.tarjetas[0]!.renglones[0]!.cantidad = '3';
    const [tarjeta] = contenidoDelDia({ dia, formas }).tarjetas;
    expect(tarjeta).toMatchObject({ totalDelGrupo: '180' });
    expect(tarjeta!.renglones.every((r) => r.cantidad === null)).toBe(true);
  });

  it('manda personaNueva sin ficha, con el primer día solo si se escribió', () => {
    const [, , nueva] = contenidoDelDia({ dia: conNueva(), formas }).personas;
    expect(nueva).toMatchObject({ ref: 'nueva-1', personaNueva: { nombres: 'Carlos' } });
    expect(nueva).not.toHaveProperty('trabajadorId');
    expect(nueva).not.toHaveProperty('primerDia');
  });

  it('las horas extra no viajan para quien va por hora', () => {
    const dia = propuesta();
    dia.personas[0]!.horasExtra = '2';
    const riego = edicion.agregarTarjeta(dia, RIEGO);
    edicion.tocarEnTarjeta(riego, 'ana');
    expect(contenidoDelDia({ dia, formas }).personas[0]!.horasExtra).toBeNull();
  });
});

describe('la causa del día incompleto', () => {
  it('se pregunta una vez y vale para todos; cada quien puede decir otra', () => {
    const dia = propuesta();
    edicion.alternarMedioDiaParaTodos(dia);
    expect(queImpideGuardar({ dia, formas })).toBe('Diga por qué fue medio día.');
    dia.causaComun = 'lluvia';
    dia.personas[1]!.causa = 'acordado';
    expect(queImpideGuardar({ dia, formas })).toBeNull();
    const causas = contenidoDelDia({ dia, formas }).personas.map((p) => p.causaDelDiaIncompleto);
    expect(causas).toEqual(['lluvia', 'acordado']);
  });

  it('también se pregunta cuando las horas escritas no llegan a la jornada', () => {
    const dia = propuesta();
    edicion.quitarTarjeta(dia, 1);
    const riego = edicion.agregarTarjeta(dia, RIEGO);
    edicion.tocarEnTarjeta(riego, 'ana');
    expect(queImpideGuardar({ dia, formas })).toContain('Escriba cuántas horas en Riego');
    riego.renglones[0]!.horas = '5';
    expect(estaIncompleto(dia, dia.personas[0]!, formas)).toBe(true);
    riego.renglones[0]!.horas = '8';
    expect(estaIncompleto(dia, dia.personas[0]!, formas)).toBe(false);
  });
});

describe('lo que impide guardar', () => {
  it('pide el nombre de la persona nueva y números bien escritos', () => {
    const dia = conNueva();
    dia.personas.at(-1)!.nueva!.nombres = ' ';
    expect(queImpideGuardar({ dia, formas })).toContain('nombre');
    const otro = propuesta();
    otro.tarjetas[0]!.renglones[0]!.cantidad = 'doce';
    expect(queImpideGuardar({ dia: otro, formas })).toContain('Revise los números de Corte');
  });

  it('nadie trabajó se puede guardar sin gente ni labores', () => {
    const dia = propuesta();
    dia.nadieTrabajo = true;
    expect(queImpideGuardar({ dia, formas })).toBeNull();
    expect(contenidoDelDia({ dia, formas })).toEqual({ nadieTrabajo: true, personas: [], tarjetas: [] });
  });

  it('lleva el error de una persona nueva a su formulario', () => {
    const dia = conNueva();
    const enviadas = dia.personas.filter((p) => p.situacion !== null);
    const errores = { 'personas.2.personaNueva.sexo': 'Elija una opción.', 'personas.0.ref': 'x' };
    expect(erroresDeLasNuevasDelDia(errores, enviadas)).toEqual({ 'personas.0.sexo': 'Elija una opción.' });
  });
});

describe('el borrador', () => {
  it('de una persona nueva guarda solo su nombre, y se recupera', () => {
    const dia = conNueva();
    dia.tarjetas[0]!.renglones[0]!.cantidad = '7';
    edicion.marcar(dia, dia.personas[1]!, 'permiso');
    const contenido = contenidoDeBorrador(dia, formas);
    expect(contenido.personas.at(-1)!.personaNueva).toEqual({ nombres: 'Carlos', apellidos: '' });
    const vuelta = diaDelBorrador(pantallaDePrueba(), contenido);
    expect(vuelta.personas.map((p) => p.situacion)).toEqual(['presente', 'permiso', null, null, 'presente']);
    expect(vuelta.tarjetas[0]!.renglones).toEqual([{ ref: 'ana', parte: null, cantidad: '7', horas: '' }]);
    expect(contenidoDeBorrador(vuelta, formas)).toEqual(contenido);
  });
});
