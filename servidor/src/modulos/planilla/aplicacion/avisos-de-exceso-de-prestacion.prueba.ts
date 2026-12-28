import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../core/compartido/pruebas/dobles-compartidos.js';
import { AvisosDePagoDePrestacion } from './avisos-de-pago-de-prestacion.js';
import { LoDebidoDeLaPrestacion } from './lo-debido-de-la-prestacion.js';
import type { PoliticaDeFiniquito } from './puertos/puertos-de-finiquito.js';
import type { RelacionParaLoDebido } from './puertos/puertos-de-pagos-de-prestacion.js';

/**
 * Una persona con sueldo de Q3,650 al mes que entró el 2025-12-01; su aguinaldo es el del 2025-12-01 al 2026-11-30. Lo que
 * corresponde se corta en la fecha del pago mientras el período corre (§26.8): al 2026-05-31 son 182 de 365 días, Q1,820.
 */
const TRABAJADOR = crypto.randomUUID();
const PERIODO = '2025-12-01';
const operador = operadorDePrueba();

const RELACION: RelacionParaLoDebido = {
  relacionId: 'relacion',
  antiguedadDesde: '2025-12-01',
  fechaDeFin: null,
  actividad: 'no_agricola',
  tipoDePago: 'sueldo',
  unidadDelSalario: 'mes',
  salarioBase: 365_000,
  condiciones: [{ vigenteDesde: '2025-12-01', tipoDePago: 'sueldo', unidadDelSalario: 'mes', salarioBase: 365_000 }],
  condicionesDeLaCadena: [],
};

const POLITICA: PoliticaDeFiniquito = {
  habilitado: true,
  prestaciones: ['aguinaldo', 'bono_14', 'vacaciones'],
  baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
  periodoAnterior: 'ventana_o_historial',
  divisorAnual: 365,
  empresaAgricola: 'no',
};

const VALORES: Record<string, string> = {
  aguinaldo_pct: '100.0000',
  bono_14_pct: '100.0000',
  vacaciones_dias_por_anio: '15.0000',
  finiquito_periodos_anteriores_max: '2.0000',
  vacaciones_meses_promedio_agricola: '3',
  vacaciones_meses_promedio_general: '12',
};

interface Escenario {
  /** Lo que suman las novedades vigentes del período (incluida la que se registra), en centavos. */
  pendientes: number;
  relacion?: RelacionParaLoDebido;
  tolerarUltimoMes?: boolean;
}

function avisos({ pendientes, relacion = RELACION, tolerarUltimoMes = true }: Escenario) {
  const loDebido = new LoDebidoDeLaPrestacion({
    relaciones: { queCubre: async () => relacion },
    historial: { historial: async () => new Map() },
    politicas: { leer: async () => POLITICA },
    cifras: { parametro: async (clave: string) => ({ valor: VALORES[clave] }) as never },
    prestaciones: { tolerarUltimoMes: async () => tolerarUltimoMes, toleranciaDeMas: async () => 1 },
  });
  return new AvisosDePagoDePrestacion({
    pagos: { pendientesDelPeriodo: async () => pendientes },
    loDebido,
    politica: { toleranciaDeMas: async () => 1 },
    devengo: { de: async () => null },
    historial: { nombres: async () => new Map([[TRABAJADOR, 'Ana López']]) },
  });
}

const codigosDe = async (escenario: Escenario, fecha: string) =>
  (
    await avisos(escenario).de(operador, {
      prestacion: 'aguinaldo',
      trabajadorId: TRABAJADOR,
      fecha,
      periodo: PERIODO,
      planillaId: crypto.randomUUID(),
    })
  ).map((aviso) => aviso.codigo);

const exceso = async (escenario: Escenario, fecha: string) =>
  (
    await avisos(escenario).de(operador, {
      prestacion: 'aguinaldo',
      trabajadorId: TRABAJADOR,
      fecha,
      periodo: PERIODO,
      planillaId: crypto.randomUUID(),
    })
  ).find((aviso) => aviso.codigo === 'pago_de_prestacion_excede_lo_debido');

describe('aviso de pago de más de aguinaldo y Bono 14', () => {
  it('un anticipo de todo el aguinaldo en mayo pasa de lo ganado a la fecha: aviso de período abierto', async () => {
    const aviso = await exceso({ pendientes: 365_000 }, '2026-05-31');

    expect(aviso).toMatchObject({ campo: 'monto' });
    expect(aviso?.mensaje).toContain('Q3650.00 de Q1820.00');
    expect(aviso?.mensaje).toContain('30/11/2026');
    expect(aviso?.mensaje).toContain('Lo que sobre no se descuenta solo');
    expect(aviso?.mensaje).toContain('"a cuenta del aguinaldo"');
  });

  it('un anticipo de Q1,000 en mayo solo avisa que es anticipo', async () => {
    expect(await codigosDe({ pendientes: 100_000 }, '2026-05-31')).toEqual(['anticipo_de_prestacion']);
  });

  it('el 100 % pagado en diciembre no avisa de exceso', async () => {
    expect(await exceso({ pendientes: 365_000 }, '2026-12-10')).toBeUndefined();
  });

  it('las dos mitades, en diciembre y en enero, no avisan de exceso', async () => {
    expect(await exceso({ pendientes: 182_500 }, '2026-12-10')).toBeUndefined();
    expect(await exceso({ pendientes: 365_000 }, '2027-01-20')).toBeUndefined();
  });

  it('con la relación terminada el 2026-05-31, un pago posterior de Q2,000 avisa con el mensaje de período cerrado', async () => {
    const relacion = { ...RELACION, fechaDeFin: '2026-05-31' };

    const aviso = await exceso({ pendientes: 200_000, relacion }, '2026-07-01');

    expect(aviso?.mensaje).toContain('Q2000.00 de Q1820.00');
    expect(aviso?.mensaje).toContain('La diferencia no se descuenta sola');
    expect(aviso?.mensaje).not.toContain('liberalidad');
  });

  it('un pago de noviembre se compara con el período completo si se tolera, y con lo ganado a la fecha si no', async () => {
    expect(await exceso({ pendientes: 365_000 }, '2026-11-25')).toBeUndefined();

    const aviso = await exceso({ pendientes: 365_000, tolerarUltimoMes: false }, '2026-11-25');

    expect(aviso?.mensaje).toContain('Q3650.00 de Q3600.00');
  });

  it('un solo pago de un período anterior al ingreso ya avisa: corresponde Q0.00', async () => {
    const relacion = { ...RELACION, antiguedadDesde: '2027-01-05' };

    const aviso = await exceso({ pendientes: 100_000, relacion }, '2027-01-20');

    expect(aviso?.mensaje).toContain('Ana López entró el 05/01/2027, después de este período');
    expect(aviso?.mensaje).toContain('no le corresponde aguinaldo de él (Q0.00)');
  });

  it('la misma tolerancia de la aprobación: hasta Q15.00 de más no avisa y un centavo después sí', async () => {
    expect(await exceso({ pendientes: 366_500 }, '2026-12-10')).toBeUndefined();
    expect(await exceso({ pendientes: 366_501 }, '2026-12-10')).toBeDefined();
  });
});
