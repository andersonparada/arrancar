import { describe, expect, it } from 'vitest';
import { asuetoDe, comisionDe, JULIO, JUNIO } from './comisiones.soporte.js';
import { crearContexto } from './contexto.js';
import { diasDeLosTramos } from './dias.js';
import {
  asignadoDe,
  codigosDeAviso,
  CONDICION_DE_JORNAL,
  CONDICION_DE_SUELDO,
  entradaDeEjemplo,
  montoDe,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { CondicionDeCalculo, EntradaDeCalculo } from './entrada.js';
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

/** Lunes a sábado de junio de 2027 antes del asueto del 30: 25 días. */
const DIAS_DE_JUNIO = Array.from({ length: 29 }, (_, i) => `2027-06-${String(i + 1).padStart(2, '0')}`)
  .filter((fecha) => new Date(`${fecha}T00:00:00Z`).getUTCDay() !== 0)
  .map((fecha) => novedadDe({ fecha }));

/** Junio de 2027 (25 días trabajados y el asueto del 30) con Q3,000.00 de comisión y el asueto de la comisión encendido. */
function conAsuetoEncendido(condicion: CondicionDeCalculo, comisionConSueldo = true): EntradaDeCalculo {
  const concepto = condicion.tipoDePago === 'sueldo' ? 'sueldo_ordinario' : 'jornal';
  const base = entradaDeEjemplo({
    periodo: JUNIO,
    tramos: [tramoDe(JUNIO, condicion, [asignadoDe(concepto)])],
    novedades: [...(concepto === 'jornal' ? DIAS_DE_JUNIO : []), comisionDe('2027-06-30', '3000.00')],
    asuetos: [asuetoDe('2027-06-30')],
    minimoMensual: 432_246,
    minimoDiario: 14_211,
  });
  const configuracion = { ...base.configuracion, comisionConSueldo, asuetoDeComisionConSueldo: true };
  return { ...base, configuracion };
}

const deComision = (entrada: EntradaDeCalculo) => {
  const recibo = reciboDe(entrada);
  return { asueto: montoDe(recibo, 'ASUETO_COMIS'), septimo: montoDe(recibo, 'SEPTIMO_COMIS') };
};

describe('asueto de la comisión con sueldo o jornal, si la empresa lo enciende (PL-COM-c)', () => {
  const SUELDO = { ...CONDICION_DE_SUELDO };

  it('paga la comisión entre los días trabajados y su sexta parte, sin volver a pagar el sueldo', () => {
    const encendido = reciboDe(conAsuetoEncendido(SUELDO));
    const apagado = conAsuetoEncendido(SUELDO);
    apagado.configuracion.asuetoDeComisionConSueldo = false;
    const antes = reciboDe(apagado);

    expect(deComision(conAsuetoEncendido(SUELDO))).toEqual({ asueto: 12_000, septimo: 52_000 });
    expect(montoDe(encendido, 'ASUETO')).toBe(0);
    expect(encendido.devengado - antes.devengado).toBe(14_000);
    expect(codigosDeAviso(encendido)).not.toContain('comision_sin_asueto');
    expect(codigosDeAviso(antes)).toContain('comision_sin_asueto');
  });

  it('entra en el IGSS como el resto de la comisión', () => {
    const recibo = reciboDe(conAsuetoEncendido(SUELDO));
    const base = recibo.devengado - montoDe(recibo, 'BONIF_INCENTIVO');

    expect(montoDe(recibo, 'IGSS_LABORAL')).toBe(Math.round((base * 483) / 10_000));
  });

  it('con sueldo y la sexta parte apagada paga el asueto sin ella', () => {
    expect(deComision(conAsuetoEncendido(SUELDO, false))).toEqual({ asueto: 12_000, septimo: 0 });
  });

  it('a jornal también, además del asueto de su jornal', () => {
    expect(deComision(conAsuetoEncendido(CONDICION_DE_JORNAL, false))).toEqual({ asueto: 12_000, septimo: 52_000 });
  });

  it('sin comisión no cambia nada', () => {
    const sinComision = { ...conAsuetoEncendido(SUELDO), novedades: [] };
    const apagado = { ...sinComision.configuracion, asuetoDeComisionConSueldo: false };

    expect(reciboDe(sinComision)).toEqual(reciboDe({ ...sinComision, configuracion: apagado }));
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
