import { describe, expect, it } from 'vitest';
import type { Concepto } from '../../servicios/conceptos.api';
import { conceptoDeCondicionNuevo, conceptosParaSumarEnCondicion, esEspecie } from './conceptos-de-condicion';

const concepto = (datos: Partial<Concepto>): Concepto =>
  ({
    id: 'x',
    tipo: 'ingreso',
    activo: true,
    naturaleza: 'bonificacion_voluntaria',
    formaDeCalculo: 'monto_fijo',
    claveDeSistema: null,
    nombre: 'Bono',
    ...datos,
  }) as Concepto;

const catalogo = [
  concepto({ id: 'a', nombre: 'Viáticos' }),
  concepto({ id: 'b', nombre: 'Anticipo', tipo: 'descuento', naturaleza: 'anticipo' }),
  concepto({ id: 'c', nombre: 'Séptimo', formaDeCalculo: 'sistema' }),
  concepto({ id: 'd', nombre: 'Comida', naturaleza: 'especie_alimentos_campo' }),
  concepto({ id: 'e', nombre: 'Antiguo', activo: false }),
  concepto({ id: 'f', nombre: 'Vivienda', naturaleza: 'ventaja_economica' }),
  concepto({ id: 'g', nombre: 'ISR retenido', tipo: 'descuento', naturaleza: 'isr', claveDeSistema: 'isr' }),
  concepto({ id: 'h', nombre: 'IGSS patronal', tipo: 'aporte_patronal', naturaleza: 'igss_patronal' }),
];

describe('conceptos que se pueden sumar a la condición', () => {
  it('en actividad agrícola ofrece ingresos, la especie y el ISR, por nombre, sin descuentos ni lo del motor', () => {
    expect(conceptosParaSumarEnCondicion(catalogo, [], 'agricola').map((c) => c.id)).toEqual(['d', 'g', 'a', 'f']);
  });

  it('fuera de la actividad agrícola no ofrece los alimentos del campo, pero sí la vivienda', () => {
    const ids = conceptosParaSumarEnCondicion(catalogo, [], 'pecuaria').map((c) => c.id);
    expect(ids).not.toContain('d');
    expect(ids).toContain('f');
  });

  it('no repite lo que la condición ya tiene', () => {
    const ya = [{ conceptoId: 'g', codigo: 'ISR', nombre: 'ISR', valor: '', cantidad: '' }];
    expect(conceptosParaSumarEnCondicion(catalogo, ya, 'agricola').map((c) => c.id)).not.toContain('g');
  });

  it('la especie nace pidiendo su fecha de consentimiento y lo demás no', () => {
    const base = { conceptoId: 'd', codigo: 'D', nombre: 'Comida', valor: '', cantidad: '' };
    expect(conceptoDeCondicionNuevo(base, catalogo[3]!).consentimientoEn).toBe('');
    expect(conceptoDeCondicionNuevo(base, catalogo[0]!)).not.toHaveProperty('consentimientoEn');
    expect(esEspecie(catalogo[5]!)).toBe(true);
    expect(esEspecie(catalogo[0]!)).toBe(false);
  });
});
