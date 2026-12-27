import { describe, expect, it } from 'vitest';
import { alimentos } from '../calculo/embargos.soporte.js';
import { TEXTOS_DE_LA_RETENCION } from './avisos-de-la-retencion.js';
import { medirRetenciones } from './disputa-de-la-retencion.js';
import {
  comun,
  lineaRetenida,
  oficio,
  paraMedir,
  persona,
  posteriores,
  type Escenario,
  type Mes,
} from './retenciones.soporte.js';

const REGLAS = { siempre: false };
const medir = (escenario: Escenario, siempre = false) => medirRetenciones(persona(escenario), { siempre });

const disputa = (escenario: Escenario, siempre = false) =>
  Object.fromEntries([...medir(escenario, siempre)].map(([id, { enDisputa }]) => [id, enDisputa]));

const CON_ALIMENTOS = [comun(), posteriores()];

/** Un solo mes retenido y los alimentos de después, con lo que diga su oficio. */
const noviembre = (cambios: Parameters<typeof oficio>[0]) => ({
  lineas: [lineaRetenida('noviembre')],
  ordenesDeHoy: CON_ALIMENTOS,
  oficios: [oficio(cambios)],
});

describe('alimentos que llegan después de un embargo común', () => {
  it('no frenan si no rigen en el período ni traen atrasos: se entrega con aviso', () => {
    const medida = medir(noviembre({})).get('noviembre');
    expect(medida).toMatchObject({ enDisputa: 0, avisos: ['alimentos_posteriores'] });
  });

  it.each([
    ['rigen desde ese período', { rigeDesde: '2026-11-15' }],
    ['no está claro desde cuándo rigen', { inicioSegunElOficio: 'no_esta_claro' as const }],
    ['el oficio alcanza lo retenido', { alcanzaLoRetenido: 'si' as const }],
  ])('frenan lo que el común pierde con su cuota delante: %s', (_caso, cambios) => {
    expect(disputa(noviembre(cambios))).toEqual({ noviembre: 30_000 });
  });

  it('con «no lo dice» rigen desde el período en que se recibió la orden', () => {
    const sinDecir = { inicioSegunElOficio: 'no_lo_dice' as const, rigeDesde: null };
    expect(disputa(noviembre({ ...sinDecir, recibidaEl: '2026-11-20' }))).toEqual({ noviembre: 30_000 });
    expect(disputa(noviembre({ ...sinDecir, recibidaEl: '2026-12-05' }))).toEqual({ noviembre: 0 });
  });

  it.each(['si' as const, 'no_esta_claro' as const])('frenan por los atrasos: %s y sin cifra', (traeAtrasos) => {
    expect(disputa(noviembre({ traeAtrasos }))).toEqual({ noviembre: 30_000 });
  });

  it('solo atrasos de más de seis meses no tienen prioridad', () => {
    const viejos = [comun(), posteriores({ alimentosAtrasadosDesde: '2026-01-01' })];
    expect(disputa({ ...noviembre({ traeAtrasos: 'si' }), ordenesDeHoy: viejos })).toEqual({ noviembre: 0 });
  });

  it('la diferencia, no la línea entera, cuando con la cuota delante todavía cabe parte', () => {
    const conCuota = [comun(100_000), posteriores({ cuota: 450_000 })];
    const escenario = {
      lineas: [lineaRetenida('noviembre', { monto: 100_000 })],
      ordenesDeHoy: conCuota,
      oficios: [oficio({ rigeDesde: '2026-11-01' })],
    };
    expect(disputa(escenario)).toEqual({ noviembre: 50_000 });
  });

  it('con Q500 de atrasos frena Q300 de diciembre y Q200 de noviembre', () => {
    const lineas = (['octubre', 'noviembre', 'diciembre'] as Mes[]).map((mes) => lineaRetenida(mes));
    const escenario = { lineas, ordenesDeHoy: CON_ALIMENTOS };
    const atrasos = [oficio({ traeAtrasos: 'si', montoDeAtrasos: 50_000 })];
    expect(disputa({ ...escenario, oficios: atrasos })).toEqual({ octubre: 0, noviembre: 20_000, diciembre: 30_000 });
  });

  it('también frenan si su inicio cae dentro del período ya retenido pero no corrieron en el recibo', () => {
    const inicio = '2026-12-20';
    const dentro = { fechaDeInicio: inicio, fechaDeNotificacion: inicio, cuota: 10_000 };
    const escenario = {
      lineas: [lineaRetenida('diciembre')],
      ordenesDeHoy: [comun(), posteriores(dentro)],
      oficios: [oficio({ recibidaEl: inicio, rigeDesde: inicio, traeAtrasos: 'si', montoDeAtrasos: 50_000 })],
    };
    expect(disputa(escenario)).toEqual({ diciembre: 30_000 });
  });

  it.each([
    {
      caso: 'pagado en el mes más reciente',
      diciembre: { pagadoLibre: 10_000 },
      frenado: [30_000, 20_000],
    },
  ])('los atrasos no se gastan en lo ya $caso', ({ diciembre, frenado: [enNoviembre, enDiciembre] }) => {
    const lineas = (['octubre', 'noviembre', 'diciembre'] as Mes[]).map((mes) =>
      lineaRetenida(mes, mes === 'diciembre' ? diciembre : {}),
    );
    const oficios = [oficio({ traeAtrasos: 'si', montoDeAtrasos: 50_000 })];
    const medida = disputa({ lineas, ordenesDeHoy: CON_ALIMENTOS, oficios });
    expect(medida).toEqual({ octubre: 0, noviembre: enNoviembre, diciembre: enDiciembre });
  });

  it('los atrasos tampoco se gastan en lo devuelto de una línea que sí alcanzan', () => {
    const lineas = (['octubre', 'noviembre', 'diciembre'] as Mes[]).map((mes) =>
      lineaRetenida(mes, mes === 'octubre' ? { devuelto: 10_000 } : {}),
    );
    const oficios = [oficio({ traeAtrasos: 'si', montoDeAtrasos: 90_000 })];
    const medida = disputa({ lineas, ordenesDeHoy: CON_ALIMENTOS, oficios });
    // Lo devuelto cuenta como salido de lo frenado: en octubre los atrasos solo toman los 200 que quedan.
    expect(medida).toEqual({ octubre: 30_000, noviembre: 30_000, diciembre: 30_000 });
  });

  it('unos alimentos cerrados antes de calcular que no corrieron también frenan por sus atrasos', () => {
    const cerrados = { ...posteriores(), sinEfectoDesde: '2026-11-15' };
    const escenario = noviembre({ traeAtrasos: 'si' });
    expect(disputa({ ...escenario, ordenesDeHoy: [comun(), cerrados] })).toEqual({ noviembre: 30_000 });
  });

  it('sin medición guardada, unos alimentos que frenan detienen la línea entera', () => {
    const medida = medirRetenciones({ ...persona(noviembre({ traeAtrasos: 'si' })), recibos: new Map() }, REGLAS);
    expect(medida.get('noviembre')?.enDisputa).toBe(30_000);
  });

  it('con un cambio por autorizar rige la versión que más frena', () => {
    const oficios = [oficio({}), oficio({ traeAtrasos: 'si' })];
    expect(disputa({ ...noviembre({}), oficios })).toEqual({ noviembre: 30_000 });
  });

  it.each([
    ['está claro y rige desde ese período', { rigeDesde: '2026-11-15' }, 'lo_alcanzan'],
    ['alcanza lo ya retenido', { alcanzaLoRetenido: 'si' as const }, 'lo_alcanzan'],
    ['no dice claro desde cuándo rige', { inicioSegunElOficio: 'no_esta_claro' as const }, 'por_aclarar'],
    ['no dice claro si trae atrasos', { traeAtrasos: 'no_esta_claro' as const }, 'por_aclarar'],
    ['está por completar', { porCompletar: true }, 'por_aclarar'],
  ])('distingue si falta aclarar el oficio o si alcanza el dinero: %s', (_caso, cambios, freno) => {
    expect(medir(noviembre(cambios)).get('noviembre')?.frenadaPorAlimentos).toBe(freno);
  });

  it('con «siempre» frena aunque el oficio no diga nada de ese período', () => {
    expect(disputa(noviembre({}), true)).toEqual({ noviembre: 30_000 });
  });

  it('noviembre y diciembre: «No los ordena» paga noviembre y «No está claro» lo frena', () => {
    const recibidaEnDiciembre = { recibidaEl: '2026-12-10', rigeDesde: '2027-01-01' };
    expect(disputa(noviembre({ ...recibidaEnDiciembre, traeAtrasos: 'no_los_ordena' }))).toEqual({ noviembre: 0 });
    expect(disputa(noviembre({ ...recibidaEnDiciembre, traeAtrasos: 'no_esta_claro' }))).toEqual({ noviembre: 30_000 });
  });
});

describe('lo detenido y lo devuelto', () => {
  const dosMeses = [lineaRetenida('noviembre', { monto: 10_000 }), lineaRetenida('diciembre', { monto: 10_000 })];

  it('lo que detiene una orden de no pagar se reparte desde lo más reciente', () => {
    expect(disputa({ lineas: dosMeses, orden: { detenido: 15_000 } })).toEqual({ noviembre: 5000, diciembre: 10_000 });
    expect(disputa({ lineas: dosMeses, orden: { detieneTodo: true } })).toEqual({
      noviembre: 10_000,
      diciembre: 10_000,
    });
  });

  it('lo devuelto es lo de las líneas de cada devolución', () => {
    const medidas = medir({ lineas: [lineaRetenida('noviembre', { devuelto: 10_000 }), lineaRetenida('diciembre')] });
    expect([medidas.get('noviembre')?.devuelto, medidas.get('diciembre')?.devuelto]).toEqual([10_000, 0]);
  });

  it('nunca baja del piso y sin la orden entre las que cuentan queda todo frenado', () => {
    expect(disputa({ lineas: [lineaRetenida('noviembre', { piso: 12_000 })] })).toEqual({ noviembre: 12_000 });
    expect(disputa({ lineas: [lineaRetenida('noviembre')], ordenesDeHoy: [] })).toEqual({ noviembre: 30_000 });
  });

  it('si la orden pide hoy menos de lo retenido, la diferencia queda en disputa', () => {
    const rebajada = { lineas: [lineaRetenida('noviembre')], ordenesDeHoy: [comun(20_000)] };
    expect(disputa(rebajada)).toEqual({ noviembre: 10_000 });
  });
});

describe('lo pagado con liberación sigue contando como disputado', () => {
  const liberado = (pagadoLiberado: number) => lineaRetenida('noviembre', { pagadoLiberado });
  const conCifra = [oficio({ traeAtrasos: 'si', montoDeAtrasos: 50_000 })];

  it('frenada por atrasos, pagar lo liberado no vuelve libre otro tanto', () => {
    const escenario = { lineas: [liberado(20_000)], ordenesDeHoy: CON_ALIMENTOS, oficios: conCifra };
    expect(disputa(escenario)).toEqual({ noviembre: 30_000 });
  });

  it('tampoco con una orden de no pagar, cuya cifra ya viene sin lo liberado', () => {
    expect(disputa({ lineas: [liberado(10_000)], orden: { detenido: 20_000 } })).toEqual({ noviembre: 30_000 });
    expect(disputa({ lineas: [liberado(10_000)], orden: { detieneTodo: true } })).toEqual({ noviembre: 30_000 });
  });

  it('una línea entregada entera con liberación no gasta los atrasos de las demás', () => {
    const lineas = [lineaRetenida('noviembre'), lineaRetenida('diciembre', { pagadoLiberado: 30_000 })];
    const escenario = { lineas, ordenesDeHoy: CON_ALIMENTOS, oficios: conCifra };
    expect(disputa(escenario)).toEqual({ noviembre: 30_000, diciembre: 30_000 });
  });

  it('si ya no hay causa, la disputa es solo lo que salió liberado y el resto queda libre', () => {
    expect(disputa({ lineas: [liberado(10_000)] })).toEqual({ noviembre: 10_000 });
  });
});

describe('otra orden de alimentos después de retener para unos alimentos', () => {
  it('avisa sin afirmar que se puede entregar: manda leer el oficio e informar a los dos juzgados', () => {
    const medida = medir({
      lineas: [lineaRetenida('noviembre', { clase: 'embargo_alimentos' })],
      ordenesDeHoy: [paraMedir(alimentos({ id: 'comun', cuota: 30_000 })), posteriores()],
    }).get('noviembre');
    expect(medida?.avisos).toEqual(['otra_orden_de_alimentos']);

    const texto = TEXTOS_DE_LA_RETENCION.otra_orden_de_alimentos;
    expect(texto).toContain('Lea su oficio antes de entregar');
    expect(texto).toContain('no pague y pida instrucciones al juzgado');
    expect(texto).toContain('informe a los dos juzgados');
    expect(texto).not.toContain('con otra fecha');
  });
});
