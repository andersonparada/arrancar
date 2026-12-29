import { describe, expect, it } from 'vitest';
import { asuetoDe, comisionDe, JULIO, JUNIO } from './comisiones.soporte.js';
import { crearContexto } from './contexto.js';
import { diasDeLosTramos } from './dias.js';
import {
  asignadoDe,
  codigosDeAviso,
  CONDICION_DE_SUELDO,
  entradaDeEjemplo,
  montoDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { EntradaDeCalculo } from './entrada.js';
import { noSuperaElMinimo } from './minimo.js';

/** Julio de 2027 con sueldo mensual y, si se dice, una comisión; mínimo no agrícola de Guatemala. */
function conSueldo(sueldo: number, comision: string | null, comisionConSueldo = true): EntradaDeCalculo {
  const condicion = { ...CONDICION_DE_SUELDO, salarioBase: sueldo };
  const base = entradaDeEjemplo({
    periodo: JULIO,
    tramos: [tramoDe(JULIO, condicion, [asignadoDe('sueldo_ordinario')])],
    novedades: comision === null ? [] : [comisionDe('2027-07-31', comision)],
    minimoMensual: 432_246,
    minimoDiario: 14_211,
  });
  return { ...base, configuracion: { ...base.configuracion, comisionConSueldo } };
}

const resumen = (entrada: EntradaDeCalculo) => {
  const recibo = reciboDe(entrada);
  return {
    septimo: montoDe(recibo, 'SEPTIMO_COMIS'),
    total: recibo.devengado - montoDe(recibo, 'BONIF_INCENTIVO'),
    igss: montoDe(recibo, 'IGSS_LABORAL'),
    neto: recibo.neto,
  };
};

describe('sueldo por mes y comisión (PL-COM-b)', () => {
  it('con la opción encendida paga la sexta parte: Q7,500.00 y neto Q7,387.75', () => {
    expect(resumen(conSueldo(400_000, '3000.00'))).toEqual({
      septimo: 50_000,
      total: 750_000,
      igss: 36_225,
      neto: 738_775,
    });
  });

  it('apagada no la paga y lo avisa: Q7,000.00 y neto Q6,911.90', () => {
    const entrada = conSueldo(400_000, '3000.00', false);

    expect(resumen(entrada)).toEqual({ septimo: 0, total: 700_000, igss: 33_810, neto: 691_190 });
    expect(codigosDeAviso(reciboDe(entrada))).toContain('comision_sin_descanso');
  });

  it('el caso del contador: sueldo Q5,000.00 y comisión Q3,000.00, neto Q8,339.45', () => {
    expect(resumen(conSueldo(500_000, '3000.00'))).toMatchObject({ total: 850_000, igss: 41_055, neto: 833_945 });
  });

  it('avisa del asueto, que no se paga aparte', () => {
    const entrada = conSueldo(500_000, '3000.00');
    const conAsueto = { ...entrada, periodo: JUNIO, asuetos: [asuetoDe('2027-06-30')] };

    expect(codigosDeAviso(reciboDe({ ...entrada, asuetos: [asuetoDe('2027-07-15')] }))).toContain(
      'comision_sin_asueto',
    );
    expect(montoDe(reciboDe(conAsueto), 'ASUETO_COMIS')).toBe(0);
  });

  it('sin comisión la opción no cambia nada', () => {
    expect(reciboDe(conSueldo(400_000, null, true))).toEqual(reciboDe(conSueldo(400_000, null, false)));
  });
});

describe('el mínimo cuenta la comisión', () => {
  it('sueldo bajo el mínimo que la comisión alcanza: recomienda, no lo da por incumplido', () => {
    const avisos = codigosDeAviso(reciboDe(conSueldo(400_000, '3000.00')));

    expect(avisos).toContain('sueldo_bajo_el_minimo_sin_comision');
    expect(avisos).not.toContain('salario_bajo_el_minimo');
  });

  it('si ni con la comisión llega, o no hay comisión, el sueldo queda bajo el mínimo como siempre', () => {
    for (const entrada of [conSueldo(300_000, '100.00'), conSueldo(400_000, null)]) {
      const avisos = codigosDeAviso(reciboDe(entrada));

      expect(avisos).toContain('salario_bajo_el_minimo');
      expect(avisos).not.toContain('sueldo_bajo_el_minimo_sin_comision');
    }
  });

  it('para embargar se compara el salario total, con la comisión', () => {
    const noSupera = (entrada: EntradaDeCalculo) => {
      const contexto = crearContexto(entrada);
      return noSuperaElMinimo(contexto, diasDeLosTramos(contexto), reciboDe(entrada).lineas);
    };

    expect(noSupera(conSueldo(400_000, null))).toBe(true);
    expect(noSupera(conSueldo(400_000, '3000.00'))).toBe(false);
  });
});
