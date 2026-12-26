import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeCierre,
  operador,
  type EscenarioDeCierre,
} from '../../../pruebas/escenario-de-cierre.soporte.js';

let escenario: EscenarioDeCierre;

beforeEach(async () => {
  escenario = await armarEscenarioDeCierre();
});

const diciembre = { ejercicio: 2026, mes: 12 };
const codigos = (revision: { hallazgos: Array<{ codigo: string }> }) => revision.hallazgos.map((h) => h.codigo);

const bolsa = (montoCentavos: number, llave: string) => ({
  rol: 'costos_agricolas_por_distribuir' as const,
  llave,
  terceroId: null,
  montoCentavos,
  etiqueta: 'Bolsa',
});

function cultivosDice(...lineas: ReturnType<typeof bolsa>[]) {
  escenario.modulos.respuestas = [
    { modulo: 'cultivos', saldos: { nombreDelModulo: 'Cultivos', lineas, pendientes: [] } },
  ];
}

describe('revisar el cierre con Cultivos: la bolsa al 31 de diciembre', () => {
  it('avisa si la bolsa tiene saldo en diciembre y en el período de cierre, y no pide motivo', async () => {
    cultivosDice(bolsa(150000, 'loc-1'), bolsa(25000, 'loc-2'));

    const revision = await escenario.revisar.ejecutar(operador, diciembre);
    const aviso = revision.hallazgos.find((h) => h.codigo === 'bolsa_agricola_con_saldo')!;

    expect(aviso.nivel).toBe('aviso');
    expect(aviso.mensaje).toContain('Q 1750.00');
    expect(codigos(await escenario.revisar.ejecutar(operador, { ejercicio: 2026, mes: 13 }))).toContain(
      'bolsa_agricola_con_saldo',
    );
  });

  it('no avisa con la bolsa en cero, con otro rol ni en otro mes', async () => {
    cultivosDice(bolsa(0, 'loc-1'));
    expect(codigos(await escenario.revisar.ejecutar(operador, diciembre))).not.toContain('bolsa_agricola_con_saldo');

    cultivosDice(bolsa(150000, 'loc-1'));
    expect(codigos(await escenario.revisar.ejecutar(operador, { ejercicio: 2026, mes: 11 }))).not.toContain(
      'bolsa_agricola_con_saldo',
    );
  });
});

describe('revisar el cierre con Cultivos: el marco NIIF', () => {
  beforeEach(() => {
    escenario.modulosActivos.activos.push('cultivos');
    escenario.marcoPorOmision.marco = 'niif_pymes';
  });

  it('con el marco NIIF y Cultivos activo, avisa que la cosecha está al costo', async () => {
    const revision = await escenario.revisar.ejecutar(operador, diciembre);
    const aviso = revision.hallazgos.find((h) => h.codigo === 'niif_cosecha_al_costo')!;

    expect(aviso.nivel).toBe('aviso');
    expect(aviso.mensaje).toContain('valor razonable');
    expect(revision.exigeMotivo).toBe(false);
  });

  it('no avisa con la base fiscal, sin Cultivos ni fuera del cierre del ejercicio', async () => {
    escenario.marcoPorOmision.marco = 'base_fiscal';
    expect(codigos(await escenario.revisar.ejecutar(operador, diciembre))).not.toContain('niif_cosecha_al_costo');

    escenario.marcoPorOmision.marco = 'niif_pymes';
    expect(codigos(await escenario.revisar.ejecutar(operador, { ejercicio: 2026, mes: 6 }))).not.toContain(
      'niif_cosecha_al_costo',
    );

    escenario.modulosActivos.activos.length = 0;
    expect(codigos(await escenario.revisar.ejecutar(operador, diciembre))).not.toContain('niif_cosecha_al_costo');
  });

  it('respeta la fila de marcos de la empresa por encima de la instalación', async () => {
    escenario.marcos.filas = [{ desdeEjercicio: 2026, marco: 'base_fiscal', edicion: null }];

    expect(codigos(await escenario.revisar.ejecutar(operador, diciembre))).not.toContain('niif_cosecha_al_costo');
  });
});

describe('revisar el cierre con Cultivos: la variación con hechos en espera', () => {
  const codigo = 'variacion_agricola_con_hechos_en_espera';

  beforeEach(() => {
    escenario.modulosActivos.activos.push('cultivos');
  });

  it('dice cuánto falta al Debe, sin afirmar un saldo, en diciembre y en el período de cierre, sin pedir motivo', async () => {
    escenario.variacionEnEspera.centavos = -123400;

    const revision = await escenario.revisar.ejecutar(operador, diciembre);
    const aviso = revision.hallazgos.find((h) => h.codigo === codigo)!;

    expect(aviso.nivel).toBe('aviso');
    expect(aviso.mensaje).toContain('le faltan Q 1,234.00 al Debe');
    expect(aviso.mensaje).not.toMatch(/saldo (deudor|acreedor)|tiene al cierre/);
    expect(revision.exigeMotivo).toBe(false);
    expect(codigos(await escenario.revisar.ejecutar(operador, { ejercicio: 2026, mes: 13 }))).toContain(codigo);
  });

  it('lo pendiente al Haber lo dice al Haber', async () => {
    escenario.variacionEnEspera.centavos = 500;

    const revision = await escenario.revisar.ejecutar(operador, diciembre);

    expect(revision.hallazgos.find((h) => h.codigo === codigo)!.mensaje).toContain('le faltan Q 5.00 al Haber');
  });

  it('no avisa sin saldo, en otro mes ni con Cultivos apagado', async () => {
    expect(codigos(await escenario.revisar.ejecutar(operador, diciembre))).not.toContain(codigo);

    escenario.variacionEnEspera.centavos = 500;
    expect(codigos(await escenario.revisar.ejecutar(operador, { ejercicio: 2026, mes: 11 }))).not.toContain(codigo);
    escenario.modulosActivos.activos.length = 0;
    expect(codigos(await escenario.revisar.ejecutar(operador, diciembre))).not.toContain(codigo);
  });
});
