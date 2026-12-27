import { describe, expect, it } from 'vitest';
import { criaNueva, datosDeParto, partoNuevo, permiteCriasVivas, resumenDelParto } from './edicion-de-parto';

const madre = { id: 'm-1', rotulo: '0123' };
const contexto = { clave: 'clave-1', unidad: 'kg' as const, hoy: '2026-12-01' };
/** La ventana ya abierta, con la historia de la madre traída y sin servicios. */
const nuevo = () => ({ ...partoNuevo(madre, '2026-12-01'), historia: { servicios: [], partos: [] } });

describe('registrar un parto', () => {
  it('parte con una cría para llenar', () => {
    const edicion = nuevo();
    expect(edicion.crias).toHaveLength(1);
    expect(edicion).toMatchObject({ tipo: 'normal', criasMuertas: '0' });
  });

  it('cada cría viva necesita su sexo', () => {
    expect(datosDeParto(nuevo(), contexto)).toEqual({
      errores: { 'crias.0.sexo': 'Elija si es macho o hembra.' },
    });
  });

  it('manda las crías con su peso convertido a kilos', () => {
    const edicion = {
      ...nuevo(),
      crias: [{ sexo: 'hembra' as const, arete: ' 0456 ', nombre: '', peso: '35' }],
    };
    expect(datosDeParto(edicion, { ...contexto, unidad: 'lb' })).toMatchObject({
      datos: {
        madreId: 'm-1',
        tipo: 'normal',
        criasMuertas: 0,
        criasMomificadas: 0,
        crias: [{ sexo: 'hembra', arete: '0456', nombre: null, pesoAlNacerKg: '15.88' }],
      },
    });
  });

  it('mellizos: una fila por cría', () => {
    const edicion = {
      ...nuevo(),
      crias: [
        { ...criaNueva(), sexo: 'macho' as const },
        { ...criaNueva(), sexo: 'hembra' as const },
      ],
    };
    expect(datosDeParto(edicion, contexto)).toMatchObject({
      datos: { crias: [{ sexo: 'macho' }, { sexo: 'hembra' }] },
    });
  });

  it('un peso mal escrito se señala en su cría', () => {
    const edicion = {
      ...nuevo(),
      crias: [{ sexo: 'macho' as const, arete: '', nombre: '', peso: 'abc' }],
    };
    expect(datosDeParto(edicion, contexto)).toMatchObject({ errores: { 'crias.0.pesoAlNacerKg': expect.any(String) } });
  });

  it('un aborto o un nacido muerto no manda crías vivas aunque haya filas', () => {
    const edicion = { ...nuevo(), tipo: 'aborto' as const, criasMuertas: '1' };
    expect(permiteCriasVivas('aborto')).toBe(false);
    expect(permiteCriasVivas('normal')).toBe(true);
    expect(datosDeParto(edicion, contexto)).toMatchObject({ datos: { tipo: 'aborto', criasMuertas: 1, crias: [] } });
  });

  it('las crías muertas deben ser un número entero', () => {
    const edicion = { ...nuevo(), criasMuertas: 'dos' };
    expect(datosDeParto(edicion, contexto)).toMatchObject({ errores: { criasMuertas: expect.any(String) } });
  });

  it('dice lo que dejó el parto', () => {
    expect(resumenDelParto(2, 0)).toBe('Parto registrado: 2 crías vivas.');
    expect(resumenDelParto(1, 1)).toBe('Parto registrado: 1 cría viva, 1 nació muerta.');
    expect(resumenDelParto(0, 2)).toBe('Parto registrado: 2 nacieron muertas.');
    expect(resumenDelParto(0, 0)).toBe('Parto registrado.');
  });
});
