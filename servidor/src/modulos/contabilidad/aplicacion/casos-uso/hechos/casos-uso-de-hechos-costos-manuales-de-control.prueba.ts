import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { InicioContable } from '../../../dominio/inicio.js';
import { eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import {
  armarEscenarioDeLaPuente,
  operador,
  type EscenarioDeLaPuente,
} from '../../../pruebas/escenario-de-salidas-de-la-puente.soporte.js';

/** CT-ORI-g, «Pruebas» 13: la partida de un costo manual de un bien de control y su anulación. */
let e: EscenarioDeLaPuente;
let c: Record<
  'sueldos' | 'porAsignar' | 'deuda' | 'diferido' | 'donaciones' | 'conceptoDeBalance' | 'ajustesDeBalance',
  string
>;

const RESULTADOS = { tipo: 'resultados', claseDeFlujo: 'operacion' } as const;

beforeEach(async () => {
  e = await armarEscenarioDeLaPuente();
  const crear = async (codigo: string, datos: Record<string, unknown> = {}) =>
    (await e.crearDetalle({ codigo, nombre: `Cuenta ${codigo}`, ...datos })).id;
  await crear('3', { nombre: 'Otras de balance', esDeDetalle: false, rubro: null, claseDeFlujo: null });
  c = {
    sueldos: await crear('2.5', { ...RESULTADOS, naturaleza: 'deudora', rubro: 'gastos_de_administracion' }),
    porAsignar: await crear('3.1', { rubro: 'otros_activos' }),
    deuda: await crear('3.2', { rubro: 'otras_cuentas_por_pagar' }),
    diferido: await crear('3.3', { rubro: 'ingresos_diferidos' }),
    donaciones: await crear('2.6', { ...RESULTADOS, naturaleza: 'acreedora', rubro: 'otros_ingresos' }),
    conceptoDeBalance: await crear('3.4', { rubro: 'otros_activos' }),
    ajustesDeBalance: await crear('3.5', { rubro: 'otros_activos' }),
  };
  e.enlaces.enlazar('gasto_por_concepto', c.conceptoDeBalance, 'concepto-balance');
  usar('planilla_de_obra', c.sueldos);
  usar('compra_sin_factura', c.deuda);
  usar('otra', c.sueldos);
});

const usar = (llave: string, cuentaId: string) => e.enlaces.enlazar('costos_manuales_de_activos', cuentaId, llave);

interface Manual {
  contrapartida: string;
  fecha?: string;
  concepto?: string | null;
  clave?: string;
}

const deControl = {
  empresaId: operador.empresaId,
  activoId: 'activo-1',
  claseId: 'clase-1',
  tipoDeRegistro: 'bien_de_control',
  enConstruccion: false,
  esReclasificacion: false,
};

const costo = ({ contrapartida, concepto = 'concepto-1', clave = 'costo-m' }: Manual) => ({
  costoId: clave,
  origen: 'manual',
  claseDeCosto: 'adquisicion',
  documentoDeCompraId: null,
  lineaDeDocumentoId: null,
  montoCentavos: 100_000,
  aplicaAlLibroFiscal: false,
  noEsEdificacion: false,
  compra: null,
  conceptoDeGastoId: concepto,
  contrapartida,
  clasificacionId: clave,
});

const registro = (datos: Manual) =>
  eventoRegistrado(
    'activos-fijos.activo_capitalizado',
    { ...deControl, fecha: datos.fecha ?? '2026-03-20', costos: [costo(datos)] },
    2,
  );

const anulacion = (datos: Manual) =>
  eventoRegistrado(
    'activos-fijos.costo_anulado',
    {
      ...deControl,
      ...costo(datos),
      fecha: datos.fecha ?? '2026-03-25',
      salida: { evento: 'activos-fijos.activo_capitalizado', llave: 'activoId', valor: 'activo-1' },
    },
    2,
  );

/** Las líneas de la última partida: cuenta, Debe y Haber. */
const ultima = () =>
  e
    .partidasAutomaticas()
    .at(-1)!
    .instantanea()
    .lineas.map(({ cuentaId, debe, haber }) => [cuentaId, debe, haber]);

const debe = (cuentaId: string) => [cuentaId, 100_000, 0];
const haber = (cuentaId: string) => [cuentaId, 0, 100_000];

/** Lo que movieron las cuentas de resultados en el ejercicio. */
const resultadosDe = (ejercicio: number) =>
  [e.cuentas.gasto, e.cuentas.ajustes, e.cuentas.recuperacion, c.sueldos, c.donaciones].reduce(
    (suma, cuentaId) => suma + e.saldo(cuentaId, ejercicio),
    0,
  );

const EN_2027 = '2027-03-25';

describe('registrar y anular un costo manual de un bien de control', () => {
  it('carga el gasto del concepto contra la contrapartida', async () => {
    await e.avisar(registro({ contrapartida: 'compra_sin_factura' }));

    expect(ultima()).toEqual([debe(e.cuentas.gasto), haber(c.deuda)]);
  });

  it('en el mismo ejercicio usa las cuentas originales aunque cambie el enlace', async () => {
    await e.avisar(registro({ contrapartida: 'compra_sin_factura' }));
    usar('compra_sin_factura', c.porAsignar);

    await e.avisar(anulacion({ contrapartida: 'compra_sin_factura' }));

    expect(ultima()).toEqual([haber(e.cuentas.gasto), debe(c.deuda)]);
  });
});

async function anularEn2027(datos: Manual): Promise<void> {
  await e.avisar(registro(datos));
  await e.avisar(anulacion({ ...datos, fecha: EN_2027 }));
}

describe('anular en otro ejercicio con la contrapartida de balance', () => {
  it.each([
    ['compra_sin_factura', 'deuda'],
    ['donacion_recibida', 'diferido'],
    ['planilla_de_obra', 'porAsignar'],
  ] as const)('%s: la contrapartida vuelve y el gasto es otro ingreso', async (contrapartida, cuenta) => {
    usar(contrapartida, c[cuenta]);

    await anularEn2027({ contrapartida });

    expect(ultima()).toEqual([haber(e.cuentas.recuperacion), debe(c[cuenta])]);
  });
});

const deResultados = async (contrapartida: string) => {
  // La donación sin enlace propio cae a la cuenta de otros ingresos.
  if (contrapartida !== 'donacion_recibida') usar(contrapartida, c.sueldos);
  await anularEn2027({ contrapartida });
};

describe('anular en otro ejercicio con la contrapartida de resultados', () => {
  it.each(['planilla_de_obra', 'donacion_recibida', 'otra'])(
    '%s: ajustes contra ajustes, sin tocar el resultado del año',
    async (contrapartida) => {
      await deResultados(contrapartida);

      expect(ultima()).toEqual([haber(e.cuentas.ajustes), debe(e.cuentas.ajustes)]);
      expect(resultadosDe(2027)).toBe(0);
      expect([e.saldo(c.sueldos, 2027), e.saldo(e.cuentas.recuperacion, 2027)]).toEqual([0, 0]);
    },
  );

  it('con ajustes enlazada a una cuenta de balance, también deja el resultado en cero', async () => {
    e.enlaces.enlazar('ajustes_de_ejercicios_anteriores', c.ajustesDeBalance);

    await deResultados('planilla_de_obra');

    expect(ultima()).toEqual([haber(c.ajustesDeBalance), debe(c.ajustesDeBalance)]);
    expect(resultadosDe(2027)).toBe(0);
  });

  it('con el concepto en una cuenta de balance, ajustes contra esa cuenta', async () => {
    await anularEn2027({ contrapartida: 'planilla_de_obra', concepto: 'concepto-balance' });

    expect(ultima()).toEqual([haber(c.conceptoDeBalance), debe(e.cuentas.ajustes)]);
  });

  it('con las dos cuentas de balance, las mismas al revés', async () => {
    await anularEn2027({ contrapartida: 'compra_sin_factura', concepto: 'concepto-balance' });

    expect(ultima()).toEqual([haber(c.conceptoDeBalance), debe(c.deuda)]);
  });
});

describe('anulado en otro ejercicio y registrado otra vez en ese año', () => {
  it.each(['compra_sin_factura', 'planilla_de_obra'])('%s: el resultado del año queda en cero', async (llave) => {
    await anularEn2027({ contrapartida: llave });
    // Con contrapartida de balance el gasto vuelve como otro ingreso; el registro nuevo lo carga otra vez.
    await e.avisar(registro({ contrapartida: llave, fecha: '2027-03-28', clave: 'costo-n' }));

    expect(resultadosDe(2027)).toBe(0);
  });
});

describe('sin concepto y luego anulado', () => {
  it('los dos hechos quedan sin partida', async () => {
    const alta = registro({ contrapartida: 'compra_sin_factura', concepto: null });
    const baja = anulacion({ contrapartida: 'compra_sin_factura', concepto: null });

    await e.avisar(alta);
    await e.avisar(baja);

    expect([e.hechos.de(alta.id)!.estado, e.hechos.de(baja.id)!.estado]).toEqual(['sin_partida', 'sin_partida']);
    expect(e.partidasAutomaticas()).toHaveLength(0);
  });
});

async function iniciarEl(fecha: string): Promise<void> {
  const datos = { caso: 'desde_la_carga', mascara: '9.9.99.99', plantilla: null } as const;
  const firmas = { firmaRepresentante: null, firmaContador: null, registroDelContador: null };
  await e.inicios.guardar(
    InicioContable.crear(Identificador.desde(operador.empresaId), { fecha, ...datos, ...firmas }),
  );
}

describe('anterior al inicio contable y anulado después', () => {
  it.each([
    { caso: 'de balance', llave: 'compra_sin_factura', inicio: '2026-01-01', fecha: '2025-11-10', alDebe: 'deuda' },
    {
      caso: 'del mismo ejercicio',
      llave: 'planilla_de_obra',
      inicio: '2026-03-01',
      fecha: '2026-02-10',
      alDebe: 'sueldos',
    },
    {
      caso: 'de uno anterior',
      llave: 'planilla_de_obra',
      inicio: '2026-01-01',
      fecha: '2025-11-10',
      alDebe: 'ajustes',
    },
  ] as const)('contrapartida $llave, $caso', async ({ llave, inicio, fecha, alDebe }) => {
    await iniciarEl(inicio);
    const alta = registro({ contrapartida: llave, fecha });
    await e.avisar(alta);
    expect(e.hechos.de(alta.id)!.estado).toBe('anterior_al_inicio');

    await e.avisar(anulacion({ contrapartida: llave }));

    const cuentaId = alDebe === 'ajustes' ? e.cuentas.ajustes : c[alDebe];
    expect(ultima()).toEqual([debe(cuentaId), haber(e.cuentas.transitoria)]);
  });
});

describe('sin enlace propio de la procedencia', () => {
  it('la donación va a otros ingresos', async () => {
    await e.avisar(registro({ contrapartida: 'donacion_recibida' }));

    expect(ultima()).toEqual([debe(e.cuentas.gasto), haber(e.cuentas.recuperacion)]);
  });

  it.each(['importacion', 'planilla_de_obra', 'compra_sin_factura', 'aporte', 'desmantelamiento', 'otra'])(
    '%s queda por contabilizar con falta_enlace',
    async (llave) => {
      e.enlaces.quitar('costos_manuales_de_activos', llave);
      const alta = registro({ contrapartida: llave });

      await e.avisar(alta);

      expect(e.hechos.de(alta.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'falta_enlace' });
    },
  );
});
