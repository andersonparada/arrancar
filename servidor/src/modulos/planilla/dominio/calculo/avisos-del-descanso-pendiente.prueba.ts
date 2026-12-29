import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_JORNAL,
  CONDICION_DE_SUELDO,
  SEMANA,
  asignadoDe,
  codigosDeAviso,
  diasDeJornal,
  entradaDeEjemplo,
  entradaDeJornalero,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';

const MIXTO = { ...CONDICION_DE_JORNAL, tipoDePago: 'mixto' as const, unidadDelSalario: 'mes' as const };
const mixtoCon = (asignados: ReturnType<typeof asignadoDe>[]) =>
  reciboDe(
    entradaDeJornalero({
      tramos: [tramoDe(SEMANA, { ...MIXTO, salarioBase: 400_000 }, asignados)],
      novedades: diasDeJornal(6),
    }),
  );
const comision = novedadDe({
  fecha: '2026-03-10',
  clase: 'monto',
  conceptoId: 'comision',
  cantidad: null,
  monto: '3000.00',
});

/** Los dos avisos temporales de PL-DESC-a. */
describe('avisos de lo que todavía no trae el día de descanso', () => {
  it('un mixto con «Sueldo ordinario» lo ve, nombrando el concepto', () => {
    const recibo = mixtoCon([asignadoDe('sueldo_ordinario')]);

    expect(recibo.avisos).toContainEqual({ codigo: 'sueldo_de_mixto_sin_descanso', detalle: 'Sueldo ordinario' });
  });

  it('un mixto sin monto fijo no lo ve, ni quien cobra por sueldo', () => {
    expect(codigosDeAviso(mixtoCon([asignadoDe('jornal')]))).not.toContain('sueldo_de_mixto_sin_descanso');
    expect(codigosDeAviso(reciboDe(entradaDeEjemplo()))).not.toContain('sueldo_de_mixto_sin_descanso');
  });

  it('una comisión además de sueldo mensual lo avisa si la empresa apagó su descanso', () => {
    const base = entradaDeEjemplo({ novedades: [comision] });
    const apagada = { ...base, configuracion: { ...base.configuracion, comisionConSueldo: false } };
    const recibo = reciboDe(apagada);

    expect(codigosDeAviso(reciboDe(base))).not.toContain('comision_sin_descanso');
    expect(codigosDeAviso(recibo)).toContain('comision_sin_descanso');
  });

  it('una comisión de quien cobra por semana no lleva ese aviso', () => {
    const condicion = { ...CONDICION_DE_SUELDO, unidadDelSalario: 'semana' as const, salarioBase: 70_000 };
    const periodo = { desde: '2026-03-01', hasta: '2026-03-31' };
    const recibo = reciboDe(
      entradaDeEjemplo({
        tramos: [tramoDe(periodo, condicion, [asignadoDe('sueldo_ordinario')])],
        novedades: [comision],
      }),
    );

    expect(codigosDeAviso(recibo)).not.toContain('comision_sin_descanso');
  });
});
