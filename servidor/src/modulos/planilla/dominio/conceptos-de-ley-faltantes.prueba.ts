import { describe, expect, it } from 'vitest';
import { conceptosDeLeyFaltantes, type IdentidadDeConcepto } from './conceptos-de-ley-faltantes.js';
import { CONCEPTOS_DE_LEY } from './conceptos-de-ley.js';

const propio = (codigo: string, nombre = `Propio ${codigo}`): IdentidadDeConcepto => ({
  claveDeSistema: null,
  codigo,
  nombre,
});

const delSistema = (): IdentidadDeConcepto[] =>
  CONCEPTOS_DE_LEY.map(({ claveDeSistema, datos }) => ({
    claveDeSistema,
    codigo: datos.codigo,
    nombre: datos.nombre,
  }));

const porClave = (existentes: IdentidadDeConcepto[], clave: string) =>
  conceptosDeLeyFaltantes(existentes).find(({ claveDeSistema }) => claveDeSistema === clave)?.datos;

describe('conceptos de ley que faltan (PL-DIA §4.3)', () => {
  it('con todos puestos no falta ninguno, y a quien le faltan los nuevos solo le faltan esos', () => {
    expect(conceptosDeLeyFaltantes(delSistema())).toEqual([]);

    const viejos = delSistema().filter(({ claveDeSistema }) => !/^(hora_ordinaria|complemento_)/.test(claveDeSistema!));
    expect(conceptosDeLeyFaltantes(viejos).map(({ datos }) => [datos.codigo, datos.ordenEnRecibo])).toEqual([
      ['HORA_ORD', 25],
      ['COMPL_MINIMO', 35],
      ['COMPL_JORNAL', 36],
      ['COMPL_COMISION', 63],
      ['COMPL_VACACIONES', 115],
    ]);
  });

  it('caso 17: con el código ocupado por un concepto propio entra como COMPL_MINIMO_2', () => {
    expect(porClave([propio('COMPL_MINIMO')], 'complemento_salario_minimo')?.codigo).toBe('COMPL_MINIMO_2');
    expect(porClave([propio('COMPL_MINIMO'), propio('COMPL_MINIMO_2')], 'complemento_salario_minimo')?.codigo).toBe(
      'COMPL_MINIMO_3',
    );
  });

  it('un nombre ocupado, sin mirar tildes ni mayúsculas, tampoco deja fuera al concepto', () => {
    expect(porClave([propio('MIAS', 'horas ORDINARIAS')], 'hora_ordinaria')?.nombre).toBe('Horas ordinarias 2');
  });

  it('el código con sufijo no pasa de 16 letras', () => {
    expect(porClave([propio('IGSS_LAB_ASUMIDA')], 'igss_laboral_asumida')?.codigo).toBe('IGSS_LAB_ASUMI_2');
  });
});
