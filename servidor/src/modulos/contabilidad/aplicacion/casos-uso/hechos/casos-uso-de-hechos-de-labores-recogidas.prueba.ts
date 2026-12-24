import { beforeEach, describe, expect, it } from 'vitest';
import { armarEscenarioDeHechos, eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';

/**
 * CT-ORI-h3: anular una labor de Cultivos de Q800.00 del 10/01/2026 que la apertura traía. La contabilidad inicia el
 * 01/02/2026 y la apertura se arma el 01/02.
 */

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
let e: Escenario;
let numero = 0;

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
  numero = 0;
  const inicio = (await e.inicios.obtener())!;
  inicio.cambiarDatos({ ...inicio.instantanea(), fecha: '2026-02-01' });
  e.enlaces.enlazar('cultivos_en_proceso', e.caja.id, 'cultivo-1');
  e.enlaces.enlazar('jornales_por_pagar', e.banco.id);
  e.enlaces.enlazar('apertura_por_regularizar', e.cuentasDeHechos.rectificar.id);
});

const jornales = (cambios: Record<string, unknown> = {}) => ({
  ...{ empresaId: 'e', laborId: 'l-1', cicloId: 'c-1', cultivoId: 'cultivo-1', claseDeCiclo: 'anual' },
  ...{ localidadId: 'loc-1', fecha: '2026-01-10', montoCentavos: 80_000, jornalesSinIgssCentavos: 0 },
  ...{ prestacionesCentavos: 0, cuotasPatronalesCentavos: 0, cargaLaboralCentavos: 0 },
  ...cambios,
});

const evento = (nombre: string, datos: object, ocurrido: string) => ({
  ...eventoRegistrado(nombre, datos),
  ocurridoEn: new Date(ocurrido),
  numero: ++numero,
});

const devengada = () => evento('cultivos.jornales_devengados', jornales(), '2026-01-10T12:00:00Z');

const anulada = (ocurrido: string, anteriorAlInicio: boolean) =>
  evento('cultivos.jornales_anulados', jornales({ fecha: ocurrido.slice(0, 10), anteriorAlInicio }), ocurrido);

const armar = async (en: string) =>
  (await e.inicios.obtener())!.marcarIniciada({ en: new Date(en), por: 'u', modulos: ['cultivos'] });

const lineas = () =>
  e
    .partidasAutomaticas()
    .map((partida) => partida.instantanea())
    .filter(({ estado }) => estado === 'contabilizada')
    .map((partida) => ({
      fecha: partida.fecha,
      lineas: partida.lineas.map(({ cuentaId, debe, haber }) => [cuentaId, debe - haber]),
    }));

const contraria = (fecha: string) => [
  {
    fecha,
    lineas: [
      [e.caja.id, -80_000],
      [e.cuentasDeHechos.rectificar.id, 80_000],
    ],
  },
];

describe('anular una labor que la apertura traía', () => {
  it('anulada antes de armar: la apertura ya no la trae y no hay partida', async () => {
    await e.avisar(devengada());
    await e.avisar(anulada('2026-01-20T12:00:00Z', true));
    await armar('2026-02-01T12:00:00Z');

    await e.reprocesar();

    expect(lineas()).toEqual([]);
  });

  it('anulada después de armar: Debe transitoria y Haber en proceso el día de la anulación', async () => {
    await e.avisar(devengada());
    await armar('2026-02-01T12:00:00Z');

    await e.avisar(anulada('2026-03-05T12:00:00Z', true));

    expect(lineas()).toEqual(expect.arrayContaining([expect.objectContaining({ fecha: '2026-03-05' })]));
    expect(lineas()[0]!.lineas).toEqual(expect.arrayContaining(contraria('2026-03-05')[0]!.lineas));
  });

  it('posterior al inicio de la empresa y anulada antes de armar, de la contabilidad en adelante: lleva partida', async () => {
    await e.avisar(devengada());
    await e.avisar(anulada('2026-02-05T12:00:00Z', false));
    await armar('2026-03-01T12:00:00Z');

    await e.reprocesar();

    expect(lineas().map(({ fecha }) => fecha)).toEqual(['2026-02-05']);
  });
});
