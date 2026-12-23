import { describe, expect, it } from 'vitest';
import { DIAS, LUNES, MINIMO_2026, entradaDelCaso, jornalDe, tarea, type Caso } from './complementos.soporte.js';
import { codigosDeAviso, reciboDe } from './entrada-de-ejemplo.soporte.js';

/** Lo que quedó sin pagar se guarda y se avisa por fecha (PL-DIA §4.4; casos 16 y 26). */
const SIN_PAGAR = new Set(['complemento_no_pagado', 'jornal_no_completado']);
const avisos = (caso: Caso) => reciboDe(entradaDelCaso(caso)).avisos.filter(({ codigo }) => SIN_PAGAR.has(codigo));

const APAGADOS = { complementoAlMinimo: 'apagado' as const, pisoDelJornal: false };

describe('motor: avisos de lo que quedó sin pagar', () => {
  it('caso 16: apagado, el caso 1 avisa Q39.21 en su fecha, aunque la semana promedie sobre el mínimo', () => {
    const novedades = DIAS.map((fecha, i) =>
      tarea(i === 0 ? '80.0000' : '150.0000', { fecha, minimoDiario: MINIMO_2026 }),
    );
    const caso: Caso = {
      novedades,
      reglas: { complementoAlMinimo: 'apagado' },
      cambios: { minimoDiario: MINIMO_2026 },
    };

    expect(avisos(caso)).toEqual([{ codigo: 'complemento_no_pagado', detalle: LUNES, monto: '39.21' }]);
    expect(codigosDeAviso(reciboDe(entradaDelCaso(caso)))).not.toContain('salario_bajo_el_minimo');
  });

  it('caso 26: medio día cortado con todo apagado avisa los Q13.18 que no son tiempo perdido', () => {
    const novedad = tarea('50.0000', { fecha: LUNES, parteDelDia: '0.5000', parteGarantizada: '1.0000' });

    expect(avisos({ novedades: [novedad], reglas: APAGADOS })).toEqual([
      { codigo: 'complemento_no_pagado', detalle: LUNES, monto: '13.18' },
    ]);
  });

  it('con los dos apagados el jornal avisa solo lo que pasa del mínimo: Q36.36 y Q3.64', () => {
    const caso = { condicion: jornalDe(13_000), novedades: [tarea('90.0000', { fecha: LUNES })], reglas: APAGADOS };

    expect(avisos(caso)).toEqual([
      { codigo: 'complemento_no_pagado', detalle: LUNES, monto: '36.36' },
      { codigo: 'jornal_no_completado', detalle: LUNES, monto: '3.64' },
    ]);
  });

  it('con el piso del jornal apagado y el mínimo completado, avisa el jornal', () => {
    const caso = {
      condicion: jornalDe(13_000),
      novedades: [tarea('90.0000', { fecha: LUNES })],
      reglas: { pisoDelJornal: false },
    };

    expect(avisos(caso)).toEqual([{ codigo: 'jornal_no_completado', detalle: LUNES, monto: '3.64' }]);
  });

  it('encendido todo, no queda nada que avisar', () => {
    expect(avisos({ novedades: [tarea('90.0000', { fecha: LUNES })] })).toEqual([]);
  });

  it('apagado y sin mínimo cargado, avisa que ese día no se pudo revisar', () => {
    const caso = { novedades: [tarea('80.0000', { fecha: LUNES, minimoDiario: null })], reglas: APAGADOS };

    expect(reciboDe(entradaDelCaso(caso)).avisos).toContainEqual({
      codigo: 'sin_minimo_para_la_fecha',
      detalle: LUNES,
    });
  });
});
