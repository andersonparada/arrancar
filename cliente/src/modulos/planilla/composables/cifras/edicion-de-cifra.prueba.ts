import { describe, expect, it } from 'vitest';
import type { EscalonDeSuspension } from '../../servicios/cifras-de-la-ley.api';
import {
  cifraNueva,
  cuerposDeCifra,
  decimalDe,
  erroresDeCifra,
  escalonesDesde,
  type EdicionDeCifra,
} from './edicion-de-cifra';

function conCampos(tabla: Parameters<typeof cifraNueva>[0], campos: Partial<EdicionDeCifra['campos']>): EdicionDeCifra {
  const edicion = cifraNueva(tabla);
  return { ...edicion, campos: { ...edicion.campos, ...campos } };
}

describe('cifras de la ley: edición', () => {
  it('acepta la coma decimal y la manda con punto', () => {
    expect(decimalDe(' 4,83 ')).toBe('4.83');
  });

  it('una cifra vacía dice qué falta, campo por campo', () => {
    const errores = erroresDeCifra(cifraNueva('parametros'));
    expect(Object.keys(errores).sort()).toEqual(['clave', 'fuente', 'valor', 'vigenteDesde']);
  });

  it('una cifra completa no tiene errores y se manda con el valor limpio', () => {
    const edicion = conCampos('parametros', {
      clave: 'igss_laboral_pct',
      valor: '4,83',
      vigenteDesde: '2027-01-01',
      fuente: ' Acuerdo 1 ',
    });
    expect(erroresDeCifra(edicion)).toEqual({});
    expect(cuerposDeCifra(edicion)).toEqual([
      { clave: 'igss_laboral_pct', vigenteDesde: '2027-01-01', valor: '4.83', fuente: 'Acuerdo 1' },
    ]);
  });

  it('un salario mínimo manda la circunscripción como número y pide los dos montos con dos decimales', () => {
    const edicion = conCampos('salarios-minimos', {
      actividad: 'agricola',
      circunscripcion: '2',
      diario: '119.215',
      mensual: '3625.89',
      vigenteDesde: '2027-01-01',
      fuente: 'AG',
    });
    expect(erroresDeCifra(edicion)).toEqual({ diario: expect.stringContaining('2 decimales') });
    edicion.campos.diario = '119.21';
    expect(cuerposDeCifra(edicion)[0]).toMatchObject({ circunscripcion: 2, diario: '119.21', mensual: '3625.89' });
  });

  it('un asueto usa su fecha como vigencia y manda el medio día como verdadero o falso', () => {
    const edicion = conCampos('asuetos', {
      fecha: '2027-03-01',
      nombre: ' Día nuevo ',
      medioDia: 'si',
      fuente: 'Decreto',
    });
    expect(erroresDeCifra(edicion)).toEqual({});
    expect(cuerposDeCifra(edicion)[0]).toEqual({
      fecha: '2027-03-01',
      efecto: 'agrega',
      nombre: 'Día nuevo',
      medioDia: true,
      aplicaA: 'todos',
      fuente: 'Decreto',
    });
  });

  it('la escala se manda un escalón por fila con la misma vigencia y fuente', () => {
    const edicion = conCampos('suspension', { vigenteDesde: '2027-01-01', fuente: 'CT art. 67' });
    edicion.escalones = [
      { antiguedadMinimaMeses: '2', comparacion: 'mayor', mesesCubiertos: '1', porcentaje: '50' },
      { antiguedadMinimaMeses: '6', comparacion: 'mayor_o_igual', mesesCubiertos: '2', porcentaje: '50,5' },
    ];
    expect(erroresDeCifra(edicion)).toEqual({});
    expect(cuerposDeCifra(edicion)).toHaveLength(2);
    expect(cuerposDeCifra(edicion)[1]).toMatchObject({
      antiguedadMinimaMeses: 6,
      porcentaje: '50.5',
      vigenteDesde: '2027-01-01',
    });
  });

  it('la escala no deja repetir la antigüedad: sería una corrección escondida', () => {
    const edicion = conCampos('suspension', { vigenteDesde: '2027-01-01', fuente: 'x' });
    edicion.escalones = [
      { antiguedadMinimaMeses: '6', comparacion: 'mayor', mesesCubiertos: '1', porcentaje: '50' },
      { antiguedadMinimaMeses: '06', comparacion: 'mayor', mesesCubiertos: '2', porcentaje: '50' },
    ];
    expect(erroresDeCifra(edicion)['escalones.1.antiguedadMinimaMeses']).toBe('Repite otro escalón.');
  });

  it('partir de la escala vigente la copia ordenada por antigüedad y sin ceros de sobra', () => {
    const vigentes = [
      { antiguedadMinimaMeses: 9, comparacion: 'mayor_o_igual', mesesCubiertos: 3, porcentaje: '50.0000' },
      { antiguedadMinimaMeses: 2, comparacion: 'mayor', mesesCubiertos: 1, porcentaje: '50.0000' },
    ] as EscalonDeSuspension[];
    expect(escalonesDesde(vigentes).map((e) => [e.antiguedadMinimaMeses, e.porcentaje])).toEqual([
      ['2', '50'],
      ['9', '50'],
    ]);
  });
});
