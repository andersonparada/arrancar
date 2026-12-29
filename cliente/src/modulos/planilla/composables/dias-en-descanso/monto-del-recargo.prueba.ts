import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { FechaConUnidadesSinSeparar, PersonaConUnidades } from '../../servicios/revision.api';
import {
  arregloDelMonto,
  preguntaDelMonto,
  problemaDeLaRespuesta,
  respuestasVacias,
  separarPorMonto,
  sePuedeResponder,
} from './monto-del-recargo';

const persona = (trabajadorId: string, cambios: Partial<PersonaConUnidades> = {}): PersonaConUnidades => ({
  trabajadorId,
  nombre: trabajadorId,
  unidades: '40.00',
  unidad: 'caja',
  jornada: '8.00',
  seCorrigeEn: null,
  ...cambios,
});

const ana = persona('ana', { montoPorResponder: { monto: '97.50' } });
const fecha: FechaConUnidadesSinSeparar = { fecha: '2026-12-24', personas: [ana, persona('beto')] };

describe('el monto de la fecha de un medio asueto', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('se pregunta aparte del reparto, con su cifra si se ven montos', () => {
    const { porResponder, porRepartir } = separarPorMonto([fecha]);

    expect(porResponder[0]!.personas.map((p) => p.nombre)).toEqual(['ana']);
    expect(porRepartir[0]!.personas.map((p) => p.nombre)).toEqual(['beto']);
    expect(preguntaDelMonto(ana)).toContain('97.50');
    expect(preguntaDelMonto(persona('c', { montoPorResponder: { monto: null } }))).toBe(
      '¿Este monto es el recargo de la tarde?',
    );
  });

  it('con «sí» pide cuántas fueron de la tarde y en cuántas horas', () => {
    const respuestas = respuestasVacias(fecha);
    expect(sePuedeResponder(fecha, respuestas)).toBe(false);
    respuestas.ana!.esElRecargo = 'si';
    expect(problemaDeLaRespuesta(ana, respuestas.ana!)).toContain('cuántas unidades');
    respuestas.ana!.cantidad = '41';
    expect(problemaDeLaRespuesta(ana, respuestas.ana!)).toBe('No pueden pasar de 40.00.');
    respuestas.ana!.cantidad = '20';

    expect(sePuedeResponder({ ...fecha, personas: [ana] }, respuestas)).toBe(true);
    expect(arregloDelMonto({ ...fecha, personas: [ana] }, respuestas)).toMatchObject({
      accion: 'responder_el_monto',
      personas: [{ trabajadorId: 'ana', esElRecargo: true, cantidad: '20', horas: '4' }],
    });
  });

  it('con «no» no pide nada más', () => {
    const respuestas = respuestasVacias({ ...fecha, personas: [ana] });
    respuestas.ana!.esElRecargo = 'no';

    expect(arregloDelMonto({ ...fecha, personas: [ana] }, respuestas).personas).toEqual([
      { trabajadorId: 'ana', horas: null, esElRecargo: false },
    ]);
  });
});
