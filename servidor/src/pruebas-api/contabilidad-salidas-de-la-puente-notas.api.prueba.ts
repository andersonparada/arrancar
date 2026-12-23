/**
 * CT-ORI-g, la nota de crédito sin marca aplicada a un activo, de punta a punta: en otro ejercicio, recogida por la
 * apertura, sobre una factura de un ejercicio cerrado, pendiente, en una mejora, con dos costos, pasada a otra obra y
 * anulada. La contabilidad empieza en 2025. La empresa se comparte: cada caso mide lo que cambia cada cuenta.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { RUTA_ACTIVOS } from './soporte/escenario-de-bandeja-de-activos.js';
import {
  anularCosto,
  armar,
  capitalizarLinea,
  comprar,
  enlazar,
  enlazarAjustesYRecuperacion,
  exigir,
  notaDeCredito,
  prepararPuente,
  saldoDelEjercicio,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;
let ajustes: string;
let recuperacion: string;

const ANIO = Number(HOY.slice(0, 4));
const EN_2025 = '2025-06-15T18:00:00.000Z';
/** La compra de 2024 que recoge la apertura, con su nota sin marca y ya capitalizada. */
const recogida = {} as { notaId: string; activoId: string };

const reprocesar = async () => exigir(await p.e.cuenta.propietario.post('/api/contabilidad/hechos/reprocesar'));

/** Una factura de Q11,200.00 capitalizada entera y su nota sin marca de Q2,240.00, lista para aplicar. */
async function facturaConNota(fecha: string, instante?: string) {
  const factura = await comprar(p, { fecha });
  const capitalizada = await capitalizarLinea(p, { lineaId: factura.lineaId, monto: '10000.00', instante });
  const notaId = await notaDeCredito(p, factura.documentoId, { fecha, marcada: false });
  return { ...factura, ...capitalizada, notaId };
}

const aplicar = (notaId: string, activoId: string, instante?: string) =>
  capitalizarLinea(p, { lineaId: notaId, monto: '-2000.00', activoId, instante });

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'puentenotas', { inicioContable: '2025-01-01', sinCompraPrevia: true });
  ({ ajustes, recuperacion } = await enlazarAjustesYRecuperacion(p));
});

const cuentas = () => [p.cuentas.puente, p.cuentas.gasto, ajustes, recuperacion, p.cuentas.transitoria];

/** El activo suma sus dos cuentas (en uso y en construcción); detrás, las demás. */
async function saldos(): Promise<number[]> {
  const todas = [p.cuentas.activo, p.cuentas.obra, ...cuentas()];
  const [enUso, enObra, ...demas] = await Promise.all(todas.map(saldoDeLaCuenta));
  return [enUso! + enObra!, ...demas];
}

/** El costo vigente de la línea en ese activo. */
async function costoDe(lineaId: string, activoId: string): Promise<string> {
  const [costo] = await comoPropietario<{ id: string }>(
    `select id from activos_fijos.costos where linea_de_documento_id = $1 and activo_id = $2 and estado = 'vigente'`,
    [lineaId, activoId],
  );
  return costo!.id;
}

/** Cuánto cambió cada cuenta: activo, puente, gasto, ajustes, recuperación y transitoria. */
async function cambios(hacer: () => Promise<unknown>): Promise<number[]> {
  const antes = await saldos();
  await hacer();
  return (await saldos()).map((saldo, i) => saldo - antes[i]!);
}

const NADA = [0, 0, 0, 0, 0, 0];

describe('en un año posterior al de la nota', () => {
  it('la primera vez va a ajustes; anularla la deshace', async () => {
    const { notaId, activoId } = await facturaConNota('2025-05-10', EN_2025);
    let costoId = '';

    const alAplicar = await cambios(async () => ({ costoId } = await aplicar(notaId, activoId)));
    const alAnular = await cambios(() => anularCosto(p, costoId));

    expect(alAplicar).toEqual([-200_000, 0, 0, 200_000, 0, 0]);
    expect(alAnular).toEqual([200_000, 0, 0, -200_000, 0, 0]);
  });

  it('aplicada en 2025, quitada y vuelta a aplicar este año: los resultados del año quedan en cero (A-1)', async () => {
    const { notaId, activoId } = await facturaConNota('2025-05-10', EN_2025);
    const { costoId } = await aplicar(notaId, activoId, EN_2025);
    const delAnio = () => Promise.all([p.cuentas.gasto, ajustes, recuperacion].map((c) => saldoDelEjercicio(c, ANIO)));
    const antes = await delAnio();

    await anularCosto(p, costoId);
    expect((await delAnio()).map((saldo, i) => saldo - antes[i]!)).toEqual([0, 0, -200_000]);
    await aplicar(notaId, activoId);

    expect((await delAnio()).map((saldo, i) => saldo - antes[i]!)).toEqual([200_000, 0, -200_000]);
  });
});

describe('dos costos de la misma nota y pasada a otra obra', () => {
  it('anular uno deshace solo el suyo; pasarlo no mueve su partida y anularlo después deja la puente en cero', async () => {
    const primera = await facturaConNota('2025-05-10', EN_2025);
    const segunda = await facturaConNota('2025-05-10', EN_2025);
    const antes = await saldos();
    for (const [monto, activoId] of [
      ['-1500.00', primera.activoId],
      ['-500.00', segunda.activoId],
    ] as const)
      await capitalizarLinea(p, { lineaId: primera.notaId, monto, activoId, instante: EN_2025 });

    const unoMenos = await cambios(async () => anularCosto(p, await costoDe(primera.notaId, segunda.activoId)));
    const pasada = await cambios(async () => {
      const ruta = `/api/activos-fijos/costos/${await costoDe(primera.notaId, primera.activoId)}/reclasificar`;
      exigir(await p.e.cuenta.propietario.post(ruta, { activoDestinoId: segunda.activoId, motivo: 'Otra obra' }));
    });

    // La vuelta del costo de Q500.00 es de otro año que su partida: el gasto se abona a otros ingresos.
    expect(unoMenos).toEqual([50_000, 0, 0, 0, -50_000, 0]);
    expect(pasada).toEqual(NADA);
    await anularCosto(p, await costoDe(primera.notaId, segunda.activoId));
    const despues = await saldos();
    expect([despues[0]! - antes[0]!, despues[1]! - antes[1]!]).toEqual([0, 0]);
  });
});

describe('en una mejora', () => {
  it('lleva la misma partida que en un activo y anular la mejora la deshace', async () => {
    const { notaId, activoId } = await facturaConNota(HOY);
    const uso = { fechaDeInicioDeUso: HOY };
    exigir(await p.e.cuenta.propietario.post(`${RUTA_ACTIVOS}/${activoId}/poner-en-uso`, uso));
    let mejoraId = '';

    const alRegistrar = await cambios(async () => {
      const mejora = await p.e.cuenta.propietario.post('/api/activos-fijos/mejoras', {
        ...{ activoId, clase: 'costo_posterior', fecha: HOY, descripcion: 'Rebaja', costosManuales: [] },
        lineas: [{ lineaId: notaId, monto: '-2000.00' }],
      });
      exigir(mejora, 201);
      mejoraId = mejora.cuerpo.id as string;
    });
    const alAnular = await cambios(async () => {
      const ruta = `/api/activos-fijos/mejoras/${mejoraId}/anular`;
      exigir(await p.e.cuenta.propietario.post(ruta, { motivo: 'Mal' }));
    });

    expect(alRegistrar).toEqual([-200_000, 0, 200_000, 0, 0, 0]);
    expect(alAnular).toEqual([200_000, 0, -200_000, 0, 0, 0]);
  });
});

/** El enlace general del gasto: sin él, la nota queda con error y lo que depende de ella espera. */
async function quitarElEnlaceDelGasto(): Promise<void> {
  const [enlace] = await comoPropietario<{ id: string }>(
    `select id from contabilidad.enlaces where rol = 'gasto_por_concepto' and llave is null and empresa_id = $1`,
    [p.e.cuenta.empresaId],
  );
  exigir(await p.e.cuenta.propietario.delete(`/api/contabilidad/enlaces/${enlace!.id}`), 204);
}

describe('con la nota todavía sin contabilizar', () => {
  it('no se asienta nada, ni el lado del activo, hasta que la nota tenga su partida', async () => {
    const factura = await comprar(p, { fecha: HOY });
    const { activoId } = await capitalizarLinea(p, { lineaId: factura.lineaId, monto: '10000.00' });
    await quitarElEnlaceDelGasto();
    const notaId = await notaDeCredito(p, factura.documentoId, { fecha: HOY, marcada: false });

    const mientras = await cambios(() => aplicar(notaId, activoId));

    expect(mientras).toEqual(NADA);
    await enlazar(p, 'gasto_por_concepto', { cuentaId: p.cuentas.gasto });
    // La nota abona el gasto y su aplicación lo devuelve: solo quedan el activo rebajado y la puente en cero.
    expect(await cambios(reprocesar)).toEqual([-200_000, 0, 0, 0, 0, 0]);
  });
});

describe('recogida por la apertura o sobre una factura de un ejercicio cerrado', () => {
  let empresa: EmpresaDePuente;

  beforeAll(async () => {
    empresa = p;
    p = await prepararPuente(entorno, 'puentenotasrecogida', { inicioContable: '2025-01-01' });
    ({ ajustes, recuperacion } = await enlazarAjustesYRecuperacion(p));
    const factura = await comprar(p, { fecha: '2024-12-12' });
    recogida.notaId = await notaDeCredito(p, factura.documentoId, { fecha: '2024-12-15', marcada: false });
    ({ activoId: recogida.activoId } = await capitalizarLinea(p, {
      lineaId: factura.lineaId,
      monto: '10000.00',
      instante: '2024-12-16T18:00:00.000Z',
    }));
    exigir(await armar(p));
    await reprocesar();
    return () => {
      p = empresa;
    };
  });

  it('la nota que recogió la apertura va contra la transitoria, y anularla la deshace', async () => {
    let costoId = '';

    const alAplicar = await cambios(async () => ({ costoId } = await aplicar(recogida.notaId, recogida.activoId)));
    const alAnular = await cambios(() => anularCosto(p, costoId));

    expect(alAplicar).toEqual([-200_000, 0, 0, 0, 0, 200_000]);
    expect(alAnular).toEqual([200_000, 0, 0, 0, 0, -200_000]);
  });

  it('anulada después de armar una aplicada antes del inicio contable, la puente queda en cero', async () => {
    const factura = await comprar(p, { fecha: '2024-12-18' });
    const { activoId } = await capitalizarLinea(p, {
      lineaId: factura.lineaId,
      monto: '10000.00',
      instante: '2024-12-20T18:00:00.000Z',
    });
    const notaId = await notaDeCredito(p, factura.documentoId, { fecha: '2024-12-19', marcada: false });
    // Se aplica en 2024 pero se registra ahora: con la apertura armada, va con la fecha del inicio.
    const { costoId } = await aplicar(notaId, activoId, '2024-12-21T18:00:00.000Z');

    const alAnular = await cambios(() => anularCosto(p, costoId));

    expect(alAnular[1]).toBe(0);
    expect(alAnular[0]).toBe(200_000);
  });

  it('sobre una factura de un ejercicio cerrado abonó otros ingresos, y de ahí sale al aplicarla', async () => {
    const factura = await comprar(p, { fecha: '2024-12-18' });
    const { activoId } = await capitalizarLinea(p, { lineaId: factura.lineaId, monto: '10000.00' });
    const notaId = await notaDeCredito(p, factura.documentoId, { fecha: HOY, marcada: false });
    await reprocesar();
    let costoId = '';

    const alAplicar = await cambios(async () => ({ costoId } = await aplicar(notaId, activoId)));
    const alAnular = await cambios(() => anularCosto(p, costoId));

    expect(alAplicar).toEqual([-200_000, 0, 0, 0, 200_000, 0]);
    expect(alAnular).toEqual([200_000, 0, 0, 0, -200_000, 0]);
  });
});
