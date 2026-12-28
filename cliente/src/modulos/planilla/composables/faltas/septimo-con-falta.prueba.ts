import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { textoDeAvisoDeRecibo } from '../planillas/avisos-de-recibo';
import {
  avisoDelMotivo,
  avisoDeRiesgo,
  nombreConNotas,
  notaDelSeptimo,
  RIESGO_DE_PERDER_EL_SEPTIMO,
} from './septimo-con-falta';

describe('el séptimo con una falta sin justificar (SEP-1)', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('advierte el riesgo solo al elegir que se pierda', () => {
    expect(avisoDeRiesgo('se_pierde')).toBe(RIESGO_DE_PERDER_EL_SEPTIMO);
    expect(avisoDeRiesgo('proporcional')).toBeNull();
    expect(avisoDeRiesgo(null)).toBeNull();
  });

  it('al clasificar advierte solo la falta injustificada y con «se pierde»', () => {
    expect(avisoDelMotivo('injustificada', true)).toContain('pierde el séptimo');
    expect(avisoDelMotivo('permiso_sin_goce', true)).toBeNull();
    expect(avisoDelMotivo('injustificada', false)).toBeNull();
  });

  it('el aviso del recibo lleva la fecha y el monto solo si llegó', () => {
    const aviso = { detalle: '2026-03-07', monto: '106.67' };
    const conMonto = textoDeAvisoDeRecibo('septimo_perdido_por_falta', aviso);
    const sinMonto = textoDeAvisoDeRecibo('septimo_perdido_por_falta', { detalle: '2026-03-07' });

    expect(conMonto).toContain('Falta sin justificar del 07/03/2026: no se paga el séptimo (');
    expect(conMonto).toContain('106.67 menos).');
    expect(sinMonto).toBe('Falta sin justificar del 07/03/2026: no se paga el séptimo.');
  });
});

describe('el aviso junto a cada persona', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('lleva la fecha y, para quien ve montos, lo que no se paga', () => {
    const nota = notaDelSeptimo('septimo_perdido_por_falta', { detalle: '2026-12-15', monto: '106.67' });

    expect(nota).toContain('15/12/2026');
    expect(nota).toContain('106.67 menos');
    expect(notaDelSeptimo('septimo_perdido_por_falta', { detalle: '2026-12-15' })).toBe('15/12/2026');
    expect(notaDelSeptimo('sin_igss', { detalle: 'x' })).toBeNull();
    expect(nombreConNotas({ nombre: 'Ana', notas: ['15/12/2026'] })).toBe('Ana (15/12/2026)');
  });
});
