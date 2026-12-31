import { describe, expect, it } from 'vitest';
import { asuetoDe, comisionDe, JUNIO, SOLO_COMISION } from './comisiones.soporte.js';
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
import { NADA_PAGADO } from './ya-pagado.js';

type Rango = EntradaDeCalculo['periodo'];

/** Un período con una comisión y el asueto de la comisión encendido; cada prueba dice su condición y sus fechas. */
function conComision(periodo: Rango, condicion: CondicionDeCalculo, cambios: Partial<EntradaDeCalculo> = {}) {
  const concepto = condicion.tipoDePago === 'sueldo' ? 'sueldo_ordinario' : 'jornal';
  const base = entradaDeEjemplo({
    periodo,
    fechaAncla: '2027-01-04',
    tramos: [tramoDe(periodo, condicion, condicion.tipoDePago === 'comision' ? [] : [asignadoDe(concepto)])],
    novedades: [comisionDe(periodo.hasta, '600.00')],
    minimoMensual: 432_246,
    minimoDiario: 14_211,
    ...cambios,
  });
  return { ...base, configuracion: { ...base.configuracion, asuetoDeComisionConSueldo: true } };
}

describe('asueto de la comisión a jornal: entre los días trabajados (PL-COM-c)', () => {
  const SEMANA = { desde: '2027-06-14', hasta: '2027-06-20' };
  const TRES_DIAS = ['2027-06-14', '2027-06-15', '2027-06-16'].map((fecha) => novedadDe({ fecha }));
  const semana = (cambios: Partial<EntradaDeCalculo>) =>
    conComision(SEMANA, CONDICION_DE_JORNAL, {
      periodicidad: 'semanal',
      asuetos: [asuetoDe('2027-06-17')],
      novedades: [...TRES_DIAS, comisionDe('2027-06-19', '600.00')],
      ...cambios,
    });

  it('semana incompleta sin ausencia anotada: Q600.00 entre 3 días, no entre 5', () => {
    const recibo = reciboDe(semana({}));

    expect(montoDe(recibo, 'ASUETO_COMIS')).toBe(20_000);
    expect(montoDe(recibo, 'SEPTIMO_COMIS')).toBe(13_333);
    expect(recibo.lineas.find(({ codigo }) => codigo === 'ASUETO_COMIS')?.valor).toBe('3.00');
  });

  it('la complementaria cuenta los días que ya tomó la ordinaria', () => {
    const complementaria = semana({
      complementaria: true,
      novedades: [comisionDe('2027-06-19', '600.00')],
      yaPagado: { ...NADA_PAGADO, novedades: TRES_DIAS },
    });

    expect(montoDe(reciboDe(complementaria), 'ASUETO_COMIS')).toBe(20_000);
  });

  it('sin ningún día trabajado no lo paga y lo avisa', () => {
    const recibo = reciboDe(semana({ novedades: [comisionDe('2027-06-19', '600.00')] }));

    expect(montoDe(recibo, 'ASUETO_COMIS')).toBe(0);
    expect(codigosDeAviso(recibo)).toContain('comision_sin_asueto');
  });
});

describe('aviso de comisión de otro período (PL-COM-c)', () => {
  const AVISO = 'comision_asueto_por_periodo';
  const SEGUNDA = { desde: '2027-06-16', hasta: '2027-06-30' };
  const delMes = (ganadaEn: string) => [{ ...comisionDe('2027-06-30', '600.00'), ganadaEn }];
  const avisos = (entrada: EntradaDeCalculo) => codigosDeAviso(reciboDe(entrada));

  it('en una quincena avisa, haya o no asueto en ella', () => {
    const quincena = { periodicidad: 'quincenal' } as const;
    const conAsueto = { ...quincena, asuetos: [asuetoDe('2027-06-30')] };

    expect(avisos(conComision(SEGUNDA, CONDICION_DE_SUELDO, conAsueto))).toContain(AVISO);
    expect(avisos(conComision(SEGUNDA, CONDICION_DE_SUELDO, quincena))).toContain(AVISO);
  });

  it('en el mes avisa solo si se ganó en otro mes', () => {
    expect(avisos(conComision(JUNIO, CONDICION_DE_SUELDO, { novedades: delMes('2027-06') }))).not.toContain(AVISO);
    expect(avisos(conComision(JUNIO, CONDICION_DE_SUELDO, { novedades: delMes('2027-05') }))).toContain(AVISO);
  });

  it('no avisa con la opción apagada ni a quien cobra solo comisión', () => {
    const quincena = { periodicidad: 'quincenal' } as const;
    const apagada = conComision(SEGUNDA, CONDICION_DE_SUELDO, quincena);
    apagada.configuracion.asuetoDeComisionConSueldo = false;

    expect(avisos(apagada)).not.toContain(AVISO);
    expect(avisos(conComision(SEGUNDA, SOLO_COMISION, quincena))).not.toContain(AVISO);
  });
});
