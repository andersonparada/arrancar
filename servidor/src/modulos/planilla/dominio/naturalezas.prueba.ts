import { describe, expect, it } from 'vitest';
import { NATURALEZAS, NATURALEZAS_VALIDAS, definicionDeNaturaleza, type Afectaciones } from './naturalezas.js';

const SS = 'afectaSeguridadSocial';
const ISR = 'afectaIsr';
const IND = 'afectaIndemnizacion';
const AGU = 'afectaAguinaldoBono14';
const VAC = 'afectaVacaciones';
const MIN = 'cuentaParaMinimo';
const EMB = 'afectaBaseEmbargable';

type Clave = keyof Afectaciones;

/** Una fila de la matriz de §3.2 con su fuente: lo que afecta cada naturaleza (lo demás, no). */
const FILAS: Array<[string, string, Clave[]]> = [
  ['salario_ordinario', 'ingreso', [SS, ISR, IND, AGU, VAC, MIN, EMB]],
  ['salario_extraordinario', 'ingreso', [SS, ISR, IND, VAC, EMB]], // CT art. 121: sin aguinaldo
  ['comision', 'ingreso', [SS, ISR, IND, AGU, VAC, EMB]], // C13: no paga el mínimo
  ['especie_alimentos_campo', 'ingreso', [SS, ISR, IND, AGU, VAC, MIN]], // C1: Constitución art. 102 d
  ['ventaja_economica', 'ingreso', [SS, ISR, IND, AGU, VAC]], // C1: CT art. 90, no paga el mínimo
  ['bonificacion_voluntaria', 'ingreso', [SS, ISR, IND, AGU, VAC, EMB]], // Acuerdo 1421 art. 4: sea cual fuere su nombre
  ['bonificacion_incentivo', 'ingreso', [ISR]], // D22-3: Decreto 78-89 art. 2
  ['bonificacion_productividad_documentada', 'ingreso', [ISR]], // C5
  ['vacaciones_gozadas', 'ingreso', [SS, ISR, IND, AGU, EMB]], // C6
  ['vacaciones_compensadas', 'ingreso', [ISR, EMB]],
  ['aguinaldo', 'ingreso', [IND]],
  ['bono_14', 'ingreso', [IND]],
  ['indemnizacion', 'ingreso', []],
  ['complemento_de_subsidio', 'ingreso', [ISR]],
  ['reembolso', 'ingreso', []],
  ['condonacion_de_deuda', 'ingreso', [SS, ISR]], // PL-8d: sin gross-up; no entra en prestaciones, mínimo ni embargo
  ['reintegro_de_descuento', 'ingreso', []], // PL-8d: no es salario (NIIF para las PYMES 2.42)
  ['condonacion_aplicada', 'descuento', []],
  ['igss_laboral', 'descuento', []],
  ['isr', 'descuento', []],
  ['embargo_alimentos', 'descuento', []],
  ['embargo_judicial', 'descuento', []],
  ['anticipo', 'descuento', []],
  ['prestamo_de_tercero', 'descuento', []],
  ['cuota_sindical', 'descuento', []],
  ['otro_descuento_voluntario', 'descuento', []],
  ['ajuste_de_neto', 'descuento', []],
  ['igss_laboral_asumida', 'aporte_patronal', []], // E4
  ['igss_patronal', 'aporte_patronal', []],
  ['irtra', 'aporte_patronal', []],
  ['intecap', 'aporte_patronal', []],
  ['provision_aguinaldo', 'provision', []],
  ['provision_bono_14', 'provision', []],
  ['provision_vacaciones', 'provision', []],
  ['provision_indemnizacion', 'provision', []],
  ['provision_cuotas_omitidas', 'provision', []], // C16
];

describe('matriz de naturalezas (§3.2)', () => {
  it('tiene una fila de prueba por cada naturaleza, y ninguna de más', () => {
    expect(FILAS.map(([naturaleza]) => naturaleza).sort()).toEqual([...NATURALEZAS_VALIDAS].sort());
  });

  it.each(FILAS)('%s es de tipo %s y afecta solo lo que dice la matriz', (naturaleza, tipo, afecta) => {
    const definicion = definicionDeNaturaleza(naturaleza)!;
    const afectadas = (Object.keys(definicion.afectaciones) as Clave[]).filter(
      (clave) => definicion.afectaciones[clave],
    );

    expect(definicion.tipo).toBe(tipo);
    expect(afectadas.sort()).toEqual([...afecta].sort());
  });

  it('la bonificación incentivo no cotiza al IGSS ni entra en indemnización, aguinaldo ni vacaciones (D22-3)', () => {
    const { afectaciones } = NATURALEZAS.bonificacion_incentivo;

    expect(afectaciones).toMatchObject({
      afectaSeguridadSocial: false,
      afectaIndemnizacion: false,
      afectaAguinaldoBono14: false,
      afectaVacaciones: false,
      cuentaParaMinimo: false,
    });
  });

  it('los ingresos que pagan una prestación cancelan su provisión (C2)', () => {
    const cancelan = Object.entries(NATURALEZAS)
      .filter(([, definicion]) => 'cancelaProvision' in definicion)
      .map(([naturaleza, definicion]) => [naturaleza, (definicion as { cancelaProvision: string }).cancelaProvision]);

    expect(cancelan).toEqual([
      ['vacaciones_gozadas', 'provision_vacaciones'],
      ['vacaciones_compensadas', 'provision_vacaciones'],
      ['aguinaldo', 'provision_aguinaldo'],
      ['bono_14', 'provision_bono_14'],
      ['indemnizacion', 'provision_indemnizacion'],
    ]);
  });

  it('la cuota laboral resta en la base del ISR', () => {
    expect(NATURALEZAS.igss_laboral.restaDeLaBaseDelIsr).toBe(true);
  });

  it('las claves heredadas de los objetos no son naturalezas', () => {
    expect(definicionDeNaturaleza('__proto__')).toBeUndefined();
    expect(definicionDeNaturaleza('constructor')).toBeUndefined();
    expect(definicionDeNaturaleza('inventada')).toBeUndefined();
  });
});
