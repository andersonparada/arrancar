import { describe, expect, it } from 'vitest';
import { CONCEPTOS_DE_LEY } from './conceptos-de-ley.js';
import { Concepto } from './concepto.js';
import { EMPRESA } from './conceptos-de-ejemplo.soporte.js';
import { NATURALEZAS } from './naturalezas.js';

const porClave = (clave: string) => CONCEPTOS_DE_LEY.find((concepto) => concepto.claveDeSistema === clave)!.datos;

describe('conceptos de ley', () => {
  it('todos son conceptos válidos de sistema', () => {
    for (const { claveDeSistema, datos } of CONCEPTOS_DE_LEY) {
      expect(() => Concepto.crearDeSistema(EMPRESA, claveDeSistema, datos), claveDeSistema).not.toThrow();
    }
  });

  it('no repiten clave, código, nombre ni lugar en el recibo', () => {
    const repetidos = (valores: unknown[]) => valores.length - new Set(valores).size;

    expect(repetidos(CONCEPTOS_DE_LEY.map((c) => c.claveDeSistema))).toBe(0);
    expect(repetidos(CONCEPTOS_DE_LEY.map((c) => c.datos.codigo))).toBe(0);
    expect(repetidos(CONCEPTOS_DE_LEY.map((c) => c.datos.nombre.toLowerCase()))).toBe(0);
    expect(repetidos(CONCEPTOS_DE_LEY.map((c) => c.datos.ordenEnRecibo))).toBe(0);
  });

  it('traen la bonificación incentivo, el séptimo y el asueto como conceptos de sistema (§22)', () => {
    expect(porClave('bonificacion_incentivo')).toMatchObject({
      naturaleza: 'bonificacion_incentivo',
      formaDeCalculo: 'sistema',
    });
    expect(porClave('septimo_dia')).toMatchObject({ naturaleza: 'salario_ordinario', formaDeCalculo: 'sistema' });
    expect(porClave('asueto_pagado')).toMatchObject({ naturaleza: 'salario_ordinario', formaDeCalculo: 'sistema' });
    expect(porClave('pago_por_suspension_sin_igss').formaDeCalculo).toBe('sistema');
  });

  it('traen todo lo que el motor usa: IGSS, IRTRA, INTECAP, ISR y las cuatro provisiones', () => {
    const naturalezas = CONCEPTOS_DE_LEY.map((concepto) => concepto.datos.naturaleza);

    expect(naturalezas).toEqual(
      expect.arrayContaining([
        'igss_laboral',
        'igss_patronal',
        'irtra',
        'intecap',
        'isr',
        'provision_aguinaldo',
        'provision_bono_14',
        'provision_vacaciones',
        'provision_indemnizacion',
      ]),
    );
  });

  it('las dos naturalezas de especie se siembran inactivas (P-8) y lo demás activo', () => {
    const inactivos = CONCEPTOS_DE_LEY.filter((concepto) => !concepto.datos.activo).map((c) => c.claveDeSistema);

    expect(inactivos).toEqual(['especie_alimentos_campo', 'ventaja_economica']);
  });

  it('el tipo de cada uno es el de su naturaleza', () => {
    for (const { datos } of CONCEPTOS_DE_LEY) expect(datos.tipo).toBe(NATURALEZAS[datos.naturaleza].tipo);
  });
});
