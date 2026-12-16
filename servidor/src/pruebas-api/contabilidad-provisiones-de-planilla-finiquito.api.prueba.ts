/**
 * Lo que el finiquito y el pago anual hacen con la provisión del aguinaldo y del Bono 14 (revisión de PL-CT, §34):
 * lo proporcional del período abierto se carga contra lo provisionado, y «liberar al pagar» no libera lo que aún se debe.
 * Cifras de referencia: salario de Q3,000, provisión de Q250 al mes.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { ProvisionadorDeLaPlanilla } from '../modulos/planilla/aplicacion/casos-uso/planillas/provisionador-de-la-planilla.js';
import type { LineaParaElEvento } from '../modulos/planilla/dominio/eventos-de-planilla.js';
import type { TipoDeProvision } from '../modulos/planilla/dominio/provisiones/movimiento-de-provision.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  devengosDelAnio,
  lineaDePago,
  movimiento,
  nuevaPersona,
  operadorDe,
  POLITICA,
  repositorio,
  saldoInicial,
  unidad,
  type Persona,
} from './planilla-provisiones.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let operador: Operador;
const provisionador = new ProvisionadorDeLaPlanilla(repositorio);

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Finiquito y provisiones anuales',
    usuario: 'finiquitoprovisiones',
    modulos: ['terceros', 'planilla', 'bancos', 'contabilidad'],
  });
  operador = await operadorDe(cuenta);
});

type Naturaleza = LineaParaElEvento['naturaleza'];

/** Aprueba una planilla de la persona: calcula con el provisionador y guarda sus movimientos, como el caso de uso. */
async function aprobar(
  persona: Persona,
  datos: {
    fecha: string;
    pagos: [Naturaleza, number][];
    provision?: readonly [Naturaleza, number];
    politica?: object;
    destino?: LineaParaElEvento['destino'];
    termina?: boolean;
  },
) {
  const planillaId = await persona.siguiente();
  const filas = datos.pagos.map(([naturaleza, centavos]) => lineaDePago(persona, { naturaleza, centavos }));
  if (datos.provision) {
    const [naturaleza, centavos] = datos.provision;
    filas.push({ ...lineaDePago(persona, { naturaleza, centavos }), tipo: 'provision' });
  }
  return unidad.ejecutar(operador, async () => {
    const plan = await provisionador.paraAprobar({
      fechaDeDevengo: datos.fecha,
      filas: filas.map((fila) => ({ ...fila, destino: datos.destino ?? fila.destino })),
      politica: { ...POLITICA, ...datos.politica },
      relacionesLiquidadas: datos.termina
        ? [
            {
              trabajadorId: persona.trabajadorId,
              relacionId: persona.relacionId,
              causaDeFin: 'renuncia',
              tipoDeContrato: 'indefinido' as const,
            },
          ]
        : [],
    });
    await repositorio.agregar({ planillaId, fecha: datos.fecha }, plan.movimientos);
    return plan;
  });
}

const saldoDe = (persona: Persona, tipo: TipoDeProvision) =>
  unidad.ejecutar(operador, async () => {
    const saldos = await repositorio.saldos({ relacionIds: [persona.relacionId], al: '2099-12-31' });
    return saldos.find((saldo) => saldo.tipo === tipo)?.saldoCentavos ?? 0;
  });

async function devengar(persona: Persona, datos: { tipo: TipoDeProvision; fechas: string[]; centavos?: number }) {
  const planillaId = await persona.siguiente();
  for (const fecha of datos.fechas) {
    const { relacionId } = persona;
    const { tipo } = datos;
    await movimiento(cuenta, {
      planillaId,
      relacionId,
      tipo,
      clase: 'devengo',
      centavos: datos.centavos ?? 25_000,
      fecha,
    });
  }
}

async function pagoAnualCompleto(persona: Persona, datos: { tipo: TipoDeProvision; fecha: string }) {
  const planillaId = await persona.siguiente();
  const { relacionId } = persona;
  await movimiento(cuenta, {
    planillaId,
    relacionId,
    tipo: datos.tipo,
    clase: 'cargo',
    centavos: 300_000,
    fecha: datos.fecha,
  });
}

/** Aguinaldo 2026 pagado en diciembre y lo devengado del período abierto hasta febrero de 2027 (Q750). */
async function aguinaldoPagadoConPeriodoAbierto(persona: Persona) {
  await devengosDelAnio(cuenta, persona);
  await pagoAnualCompleto(persona, { tipo: 'aguinaldo', fecha: '2026-12-15' });
  await devengar(persona, { tipo: 'aguinaldo', fechas: ['2026-12-31', '2027-01-31', '2027-02-28'] });
}

const FINIQUITO_DE_MARZO = { fecha: '2027-03-31', termina: true, provision: ['provision_aguinaldo', 25_000] } as const;

describe('el finiquito carga el proporcional del período abierto contra la provisión', () => {
  it('a) aguinaldo pagado y renuncia en marzo: el proporcional sale de la provisión, sin exceso ni liberación', async () => {
    const persona = await nuevaPersona(cuenta);
    await aguinaldoPagadoConPeriodoAbierto(persona);

    const plan = await aprobar(persona, { ...FINIQUITO_DE_MARZO, pagos: [['aguinaldo', 100_000]] });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 100_000, excesoCentavos: 0 });
    expect(plan.liberaciones.filter(({ tipo }) => tipo === 'aguinaldo')).toEqual([]);
    expect(await saldoDe(persona, 'aguinaldo')).toBe(0);
  });

  it('b) lo mismo con el Bono 14 pagado en julio y fin el 15-10', async () => {
    const persona = await nuevaPersona(cuenta);
    const meses = ['2025-07-31', '2025-08-31', '2025-09-30', '2025-10-31', '2025-11-30', '2025-12-31'].concat([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
      '2026-05-31',
      '2026-06-30',
    ]);
    await devengar(persona, { tipo: 'bono_14', fechas: meses });
    await pagoAnualCompleto(persona, { tipo: 'bono_14', fecha: '2026-07-15' });
    await devengar(persona, { tipo: 'bono_14', fechas: ['2026-07-31', '2026-08-31', '2026-09-30'] });

    const plan = await aprobar(persona, {
      fecha: '2026-10-15',
      termina: true,
      provision: ['provision_bono_14', 12_500],
      pagos: [['bono_14', 87_500]],
    });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 87_500, excesoCentavos: 0 });
    expect(plan.liberaciones.filter(({ tipo }) => tipo === 'bono_14')).toEqual([]);
    expect(await saldoDe(persona, 'bono_14')).toBe(0);
  });

  it('c) fin el 15-12 con el aguinaldo del período cerrado sin pagar: el cargo consume el cerrado y el abierto', async () => {
    const persona = await nuevaPersona(cuenta);
    await devengosDelAnio(cuenta, persona);

    const plan = await aprobar(persona, {
      fecha: '2026-12-15',
      termina: true,
      provision: ['provision_aguinaldo', 12_500],
      pagos: [['aguinaldo', 312_500]],
    });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 312_500, excesoCentavos: 0 });
    expect(await saldoDe(persona, 'aguinaldo')).toBe(0);
  });

  it('d) con un alza de salario en el período abierto solo la diferencia va al exceso', async () => {
    const persona = await nuevaPersona(cuenta);
    await aguinaldoPagadoConPeriodoAbierto(persona);

    const plan = await aprobar(persona, { ...FINIQUITO_DE_MARZO, pagos: [['aguinaldo', 120_000]] });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 100_000, excesoCentavos: 20_000 });
    expect(plan.liberaciones.filter(({ tipo }) => tipo === 'aguinaldo')).toEqual([]);
    expect(await saldoDe(persona, 'aguinaldo')).toBe(0);
  });

  it('e) con destino producción nada llega a la recuperación de provisiones', async () => {
    const persona = await nuevaPersona(cuenta);
    await aguinaldoPagadoConPeriodoAbierto(persona);

    const plan = await aprobar(persona, {
      ...FINIQUITO_DE_MARZO,
      pagos: [['aguinaldo', 100_000]],
      destino: 'produccion',
    });

    expect(plan.liberaciones.filter(({ tipo }) => tipo === 'aguinaldo')).toEqual([]);
    expect(plan.movimientos.filter(({ clase, tipo }) => clase === 'liberacion' && tipo === 'aguinaldo')).toEqual([]);
    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 100_000, excesoCentavos: 0 });
  });

  it('si se pagó menos de lo provisionado, libera solo el sobrante real y deja el saldo en cero', async () => {
    const persona = await nuevaPersona(cuenta);
    await aguinaldoPagadoConPeriodoAbierto(persona);

    const plan = await aprobar(persona, { ...FINIQUITO_DE_MARZO, pagos: [['aguinaldo', 80_000]] });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 80_000, excesoCentavos: 0 });
    expect(plan.liberaciones).toContainEqual(expect.objectContaining({ tipo: 'aguinaldo', montoCentavos: 20_000 }));
    expect(await saldoDe(persona, 'aguinaldo')).toBe(0);
  });
});

describe('liberar_al_pagar con saldo inicial a mitad del período', () => {
  const POLITICA_AL_PAGAR = { sobranteDeProvision: 'liberar_al_pagar' as const };

  async function conSaldoInicialDeJunio(persona: Persona) {
    await saldoInicial(cuenta, persona, { corte: '2026-06-30', aguinaldo: 175_000 });
    await devengar(persona, {
      tipo: 'aguinaldo',
      fechas: ['2026-07-31', '2026-08-31', '2026-09-30', '2026-10-31', '2026-11-30'],
    });
  }

  it('f) la mitad pagada en diciembre no libera nada y queda la otra mitad', async () => {
    const persona = await nuevaPersona(cuenta);
    await conSaldoInicialDeJunio(persona);

    const plan = await aprobar(persona, {
      fecha: '2026-12-15',
      pagos: [['aguinaldo', 150_000]],
      politica: POLITICA_AL_PAGAR,
    });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 150_000, excesoCentavos: 0 });
    expect(plan.liberaciones).toEqual([]);
    expect(await saldoDe(persona, 'aguinaldo')).toBe(150_000);
  });

  it('g) el pago de enero carga la otra mitad y tampoco libera', async () => {
    const persona = await nuevaPersona(cuenta);
    await conSaldoInicialDeJunio(persona);
    await aprobar(persona, { fecha: '2026-12-15', pagos: [['aguinaldo', 150_000]], politica: POLITICA_AL_PAGAR });

    const plan = await aprobar(persona, {
      fecha: '2027-01-15',
      pagos: [['aguinaldo', 150_000]],
      politica: POLITICA_AL_PAGAR,
    });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 150_000, excesoCentavos: 0 });
    expect(plan.liberaciones).toEqual([]);
    expect(await saldoDe(persona, 'aguinaldo')).toBe(0);
  });

  it('h) con el pago completo libera solo el sobrante real', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, { corte: '2025-11-30', aguinaldo: 15_000 });
    await devengosDelAnio(cuenta, persona);

    const plan = await aprobar(persona, {
      fecha: '2026-12-15',
      pagos: [['aguinaldo', 310_000]],
      politica: POLITICA_AL_PAGAR,
    });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 310_000, excesoCentavos: 0 });
    expect(plan.liberaciones).toEqual([expect.objectContaining({ tipo: 'aguinaldo', montoCentavos: 5_000 })]);
    expect(await saldoDe(persona, 'aguinaldo')).toBe(0);
  });
});
