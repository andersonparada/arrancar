import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  alternarPersona,
  conCausaDelLote,
  conCausaPropia,
  conConstanciaEscrita,
  conOtraCausa,
  datosDeTemporada,
  desmarcarTodas,
  idsElegidos,
  marcarTodas,
  pendientesDeCausa,
  rechazadasPorElServidor,
  personasConOtraCausa,
  problemasDeTemporada,
  quitarDelLote,
  resumenDeTemporada,
  sinConstanciaEscrita,
  temporadaNueva,
} from './edicion-de-temporada';

beforeEach(() => setActivePinia(createPinia()));

const lleno = () => ({
  ...temporadaNueva(),
  fechaDeFin: '2026-06-14',
  confirmoSinInamovilidad: true,
  elegidas: { a: true, b: true } as Record<string, true>,
});

describe('marcar personas', () => {
  it('alternar marca y desmarca, y al desmarcar olvida su causa propia y su aviso', () => {
    let edicion = alternarPersona(temporadaNueva(), 'a');
    expect(idsElegidos(edicion)).toEqual(['a']);
    edicion = { ...conCausaPropia(edicion, 'a', 'mutuo_acuerdo'), sinCalzar: ['a'] };
    edicion = conConstanciaEscrita(edicion, 'a', true);
    edicion = alternarPersona(edicion, 'a');
    expect(idsElegidos(edicion)).toEqual([]);
    expect(edicion.causasPorTrabajador).toEqual({});
    expect(edicion.conOtraCausa).toEqual({});
    expect(edicion.constanciasPorEscrito).toEqual({});
    expect(edicion.sinCalzar).toEqual([]);
  });

  it('marcar todas suma sin soltar las que ya estaban y desmarcar todas las quita', () => {
    const edicion = marcarTodas(alternarPersona(temporadaNueva(), 'x'), ['a', 'b']);
    expect(idsElegidos(edicion).sort()).toEqual(['a', 'b', 'x']);
    expect(idsElegidos(desmarcarTodas(edicion, ['a', 'b']))).toEqual(['x']);
  });
});

describe('causa por persona', () => {
  it('una causa igual a la del lote no se guarda como propia y la persona vuelve al lote sin quedar trabada', () => {
    const aparte = conOtraCausa({ ...lleno(), causaDeFin: 'despido_injustificado' }, 'a');
    expect(pendientesDeCausa(aparte)).toEqual(['a']);
    const devuelta = conCausaPropia(aparte, 'a', 'despido_injustificado');
    expect(devuelta.causasPorTrabajador).toEqual({});
    expect(pendientesDeCausa(devuelta)).toEqual([]);
    expect(problemasDeTemporada(devuelta)).toEqual({});
  });

  it('quien el servidor marcó sigue pendiente hasta que se le cambia la causa o se quita', () => {
    const marcado = { ...lleno(), sinCalzar: ['a'] };
    expect(pendientesDeCausa(marcado)).toEqual(['a']);
    expect(personasConOtraCausa(marcado)).toEqual(['a']);
    expect(pendientesDeCausa(conCausaPropia(marcado, 'a', 'mutuo_acuerdo'))).toEqual([]);
    expect(pendientesDeCausa(quitarDelLote(marcado, 'a'))).toEqual([]);
  });

  it('si la causa del lote deja de ser fin de plazo u obra, quienes el servidor marcó dejan de estar trabados', () => {
    const marcado = { ...lleno(), sinCalzar: ['a', 'b'] };
    expect(problemasDeTemporada(marcado).personas).toBeDefined();
    const cambiada = conCausaDelLote(marcado, 'despido_injustificado');
    expect(cambiada.sinCalzar).toEqual([]);
    expect(pendientesDeCausa(cambiada)).toEqual([]);
    expect(problemasDeTemporada(cambiada)).toEqual({});
    expect(datosDeTemporada(cambiada).causaDeFin).toBe('despido_injustificado');
  });

  it('elegirle a quien no calzaba la misma causa del lote cuando ya no es fin de plazo no la deja trabada', () => {
    const marcado = conCausaDelLote({ ...lleno(), sinCalzar: ['a'] }, 'despido_injustificado');
    const elegida = conCausaPropia(marcado, 'a', 'despido_injustificado');
    expect(pendientesDeCausa(elegida)).toEqual([]);
    expect(problemasDeTemporada(elegida)).toEqual({});
  });

  it('con fin de plazo u obra en el lote, volver a elegirlo para quien no calza sigue sin valer', () => {
    const marcado = { ...lleno(), sinCalzar: ['a'] };
    expect(pendientesDeCausa(conCausaPropia(marcado, 'a', 'fin_de_plazo_u_obra'))).toEqual(['a']);
  });

  it('con despido en el lote, quien tenía fin de plazo propio y el servidor rechazó queda marcado y pendiente', () => {
    const propia = conCausaPropia(conCausaDelLote(lleno(), 'despido_injustificado'), 'a', 'fin_de_plazo_u_obra');
    const rechazada = { ...propia, sinCalzar: ['a'] };
    expect(personasConOtraCausa(rechazada)).toContain('a');
    expect(rechazadasPorElServidor(rechazada)).toEqual(['a']);
    expect(pendientesDeCausa(rechazada)).toEqual(['a']);
    expect(problemasDeTemporada(rechazada).personas).toContain('cámbieles la causa');
    const corregida = conCausaPropia(rechazada, 'a', 'mutuo_acuerdo');
    expect(pendientesDeCausa(corregida)).toEqual([]);
  });

  it('volver a fin de plazo u obra no revive el aviso viejo: solo vale lo que el servidor diga después', () => {
    const cambiada = conCausaDelLote(
      conCausaDelLote({ ...lleno(), sinCalzar: ['a'] }, 'despido_injustificado'),
      'fin_de_plazo_u_obra',
    );
    expect(pendientesDeCausa(cambiada)).toEqual([]);
  });

  it('al cambiar la causa del lote, quien tenía esa misma causa como propia vuelve al lote', () => {
    const conPropia = conCausaPropia(lleno(), 'a', 'despido_injustificado');
    const cambiada = conCausaDelLote(conPropia, 'despido_injustificado');
    expect(cambiada.causasPorTrabajador).toEqual({});
    expect(pendientesDeCausa(cambiada)).toEqual([]);
  });

  it('quitar la causa propia deja a la persona pendiente, no en el lote', () => {
    const sinCausa = conCausaPropia(conCausaPropia(lleno(), 'a', 'renuncia'), 'a', null);
    expect(pendientesDeCausa(sinCausa)).toEqual(['a']);
    expect(problemasDeTemporada(sinCausa).personas).toContain('cámbieles la causa');
  });
});

describe('renuncia y mutuo acuerdo: constan por escrito (CT arts. 30 y 83)', () => {
  it('piden la casilla por persona y sin ella no se puede enviar', () => {
    const renuncia = conCausaPropia(lleno(), 'a', 'renuncia');
    expect(sinConstanciaEscrita(renuncia)).toEqual(['a']);
    expect(problemasDeTemporada(renuncia).constancias).toContain('Consta por escrito y firmado por el trabajador');
    const confirmada = conConstanciaEscrita(renuncia, 'a', true);
    expect(sinConstanciaEscrita(confirmada)).toEqual([]);
    expect(problemasDeTemporada(confirmada)).toEqual({});
  });

  it('manda solo las casillas de quienes tienen renuncia o mutuo acuerdo y siguen en el lote', () => {
    let edicion = conCausaPropia(conCausaPropia(lleno(), 'a', 'mutuo_acuerdo'), 'b', 'despido_justificado');
    edicion = conConstanciaEscrita(conConstanciaEscrita(edicion, 'a', true), 'z', true);
    const datos = datosDeTemporada(edicion);
    expect(datos.causasPorTrabajador).toEqual({ a: 'mutuo_acuerdo', b: 'despido_justificado' });
    expect(datos.constanciasPorEscrito).toEqual(['a']);
    expect(datosDeTemporada(lleno()).constanciasPorEscrito).toBeUndefined();
  });

  it('cambiar la causa a una que no es renuncia ni mutuo acuerdo olvida la casilla', () => {
    const confirmada = conConstanciaEscrita(conCausaPropia(lleno(), 'a', 'renuncia'), 'a', true);
    const otra = conCausaPropia(confirmada, 'a', 'despido_justificado');
    expect(otra.constanciasPorEscrito).toEqual({});
    expect(sinConstanciaEscrita(otra)).toEqual([]);
  });

  it('la casilla de quien se quita del lote no se manda', () => {
    const confirmada = conConstanciaEscrita(conCausaPropia(lleno(), 'a', 'renuncia'), 'a', true);
    expect(datosDeTemporada(quitarDelLote(confirmada, 'a')).constanciasPorEscrito).toBeUndefined();
  });
});

describe('validar y armar el envío', () => {
  it('pide fecha, personas y la casilla de inamovilidad', () => {
    const problemas = problemasDeTemporada(temporadaNueva());
    expect(Object.keys(problemas).sort()).toEqual(['confirmoSinInamovilidad', 'fechaDeFin', 'personas']);
  });

  it('con todo completo no hay problemas, pero con una persona sin causa que le sirva sí', () => {
    expect(problemasDeTemporada(lleno())).toEqual({});
    expect(problemasDeTemporada({ ...lleno(), sinCalzar: ['b'] }).personas).toContain('cámbieles la causa');
  });

  it('manda la causa propia solo de quienes siguen en el lote', () => {
    const edicion = conCausaPropia(conCausaPropia(lleno(), 'a', 'despido_justificado'), 'z', 'renuncia');
    const datos = datosDeTemporada(edicion);
    expect(datos.trabajadorIds).toEqual(['a', 'b']);
    expect(datos.causaDeFin).toBe('fin_de_plazo_u_obra');
    expect(datos.causasPorTrabajador).toEqual({ a: 'despido_justificado' });
    expect(datosDeTemporada(lleno()).causasPorTrabajador).toBeUndefined();
  });

  it('el resumen dice cuántas personas, la fecha, la causa y que es todo o nada', () => {
    const resumen = resumenDeTemporada(conCausaPropia(lleno(), 'a', 'despido_justificado'));
    expect(resumen).toContain('2 personas');
    expect(resumen).toContain('Fin del plazo o de la obra');
    expect(resumen).toContain('1 con otra causa');
    expect(resumen).toContain('todo o nada');
  });
});
