/** CT-ORI-u: al regenerar, un costo que llegó después de un cambio de concepto se rehace después de él. */
import { beforeEach, describe, expect, it } from 'vitest';
import { eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import {
  armarEscenarioDeCostoAsignado,
  delMovimiento,
  movimiento,
  nota,
} from '../../../pruebas/escenario-de-costo-asignado.soporte.js';
import { regenerar } from '../../../pruebas/regeneracion.soporte.js';
import { saldoDe } from '../../../pruebas/saldos-de-partidas.soporte.js';

let s: Awaited<ReturnType<typeof armarEscenarioDeCostoAsignado>>;
/** Las cuentas de los conceptos X (`concepto-1`) e Y (`concepto-2`). */
let x: string;
let y: string;

type Tipo = 'resultados' | 'balance';

async function cuenta(numero: number, tipo: Tipo) {
  const codigo = `${tipo === 'resultados' ? 2 : 1}.${numero}`;
  const deResultados = { tipo, rubro: 'otros_gastos', claseDeFlujo: 'operacion', naturaleza: 'deudora' } as const;
  const datos = { codigo, nombre: `Cuenta ${codigo}`, ...(tipo === 'resultados' ? deResultados : {}) };
  return (await s.e.crearDetalle(datos)).id;
}

async function conceptos(deX: Tipo, deY: Tipo) {
  [x, y] = [await cuenta(6, deX), await cuenta(7, deY)];
  s.e.enlaces.enlazar('concepto_bancario', x, 'concepto-1');
  s.e.enlaces.enlazar('concepto_bancario', y, 'concepto-2');
}

beforeEach(async () => {
  s = await armarEscenarioDeCostoAsignado();
});

const deQ800 = (conceptoId: string) => [{ ...nota().conceptos[0]!, conceptoId, montoCentavos: 80_000 }];

const corregida = () =>
  eventoRegistrado('bancos.movimiento_corregido', {
    ...{ empresaId: 'e', movimientoId: 'mov-1', antes: nota() },
    despues: nota({ montoCentavos: 80_000, conceptos: deQ800('concepto-1') }),
  });

const cambio = (fecha: string) =>
  eventoRegistrado('bancos.movimiento_reclasificado', {
    ...{ empresaId: 'e', movimientoId: 'mov-1', cuentaBancariaId: 'banco-1', tipo: 'debito', fecha },
    ...{ fechaOriginal: '2026-03-10', montoCentavos: 80_000, revertido: false },
    ...{ conceptosAntes: deQ800('concepto-1'), conceptosDespues: deQ800('concepto-2') },
    ...{ marcadoAntes: false, marcadoDespues: false },
  });

const costoDeY = (fecha: string) =>
  delMovimiento({ fecha, conceptoBancarioId: 'concepto-2', montoCentavos: 80_000, baseCentavos: 80_000 });

/** La nota corregida, reclasificada de X a Y y después asignada a un ciclo con Y. */
async function preparar(fechas: { cambio: string; costo: string }) {
  const eventos = { cambio: cambio(fechas.cambio), costo: costoDeY(fechas.costo) };
  await s.e.avisar(movimiento(), corregida(), eventos.cambio, eventos.costo);
  return eventos;
}

const saldos = () => [x, y, s.cuentas.enProceso, s.cuentas.otrosIngresos].map((id) => saldoDe(s.e, id));
const estado = (id: string) => s.e.hechos.de(id)?.estado;

/** En otro año el costo no sale del gasto: va a otros ingresos y Y conserva lo que se gastó en 2026. */
const esperados = (costo: string) => (costo < '2027' ? [0, 0, 80_000, 0] : [0, 80_000, 80_000, -80_000]);

const CASOS = [
  ['de resultados a resultados', 'resultados', 'resultados'],
  ['de balance a resultados', 'balance', 'resultados'],
  ['de resultados a balance', 'resultados', 'balance'],
] as const;

const FECHAS = [
  ['cambio y costo en meses posteriores', { cambio: '2026-04-02', costo: '2026-05-10' }],
  ['cambio en el mismo mes', { cambio: '2026-03-20', costo: '2026-05-10' }],
  ['costo en otro año', { cambio: '2026-04-02', costo: '2027-02-10' }],
] as const;

describe.each(CASOS)('regenerar el mes de la nota, %s', (_, deX, deY) => {
  it.each(FECHAS)('el costo se rehace después del cambio: %s', async (__, fechas) => {
    await conceptos(deX, deY);
    const eventos = await preparar(fechas);
    expect(saldos()).toEqual(esperados(fechas.costo));

    const { reproceso } = await regenerar(s.e, 2026, 3);

    expect(reproceso).toMatchObject({ conError: 0 });
    expect(saldos()).toEqual(esperados(fechas.costo));
    expect([estado(eventos.cambio.id), estado(eventos.costo.id)]).toEqual(['contabilizado', 'contabilizado']);
  });
});

describe('si el cambio no se puede rehacer', () => {
  it('el costo lo espera a la vista, y los dos entran al enlazar la cuenta', async () => {
    await conceptos('resultados', 'resultados');
    const eventos = await preparar({ cambio: '2026-04-02', costo: '2026-05-10' });
    s.e.enlaces.quitar('concepto_bancario', 'concepto-2');

    await regenerar(s.e, 2026, 3);

    expect(s.e.hechos.de(eventos.costo.id)).toMatchObject({
      estado: 'con_error',
      errorCodigo: 'reclasificacion_anterior_por_contabilizar',
      errorDetalle: expect.stringContaining('Este costo espera a que se contabilice un cambio anterior'),
    });
    expect(saldos()).toEqual([80_000, 0, 0, 0]);

    s.e.enlaces.enlazar('concepto_bancario', y, 'concepto-2');
    await s.e.reprocesar();

    expect(saldos()).toEqual([0, 0, 80_000, 0]);
  });
});

/** La nota de diciembre y su costo de enero: regenerar enero no toca lo que la corrección asentó en diciembre. */
const deDiciembre = () => movimiento({ fecha: '2026-12-15' });
const deEnero = () => delMovimiento({ fecha: '2027-01-20' });
const corregidaEnDiciembre = () =>
  eventoRegistrado('bancos.movimiento_corregido', {
    ...{ empresaId: 'e', movimientoId: 'mov-1', antes: nota({ fecha: '2026-12-15' }) },
    despues: nota({ fecha: '2026-12-16' }),
  });

const ORDENES = [
  [
    'el costo llegó después de la corrección y su mes se regeneró',
    async () => {
      await s.e.avisar(deDiciembre(), corregidaEnDiciembre(), deEnero());
      await regenerar(s.e, 2026, 12);
    },
  ],
  [
    'la corrección llegó después del costo',
    async () => {
      await s.e.avisar(deDiciembre(), deEnero(), corregidaEnDiciembre());
    },
  ],
] as const;

const deLaNota = () =>
  s.e
    .partidasAutomaticas()
    .map((partida) => partida.instantanea())
    .filter((partida) => partida.origenModulo === 'bancos.movimientos')
    .map(({ fecha, estado: como }) => `${fecha} ${como}`);

describe.each(ORDENES)('regenerar el mes de un costo cuando %s', (_, preparar2026) => {
  it.each([false, true])('no rehace la nota del año anterior (ejercicio cerrado: %s)', async (ejercicio) => {
    s.e.enlaces.enlazar('ajustes_de_ejercicios_anteriores', s.e.cuentasDeHechos.reversa.id);
    await preparar2026();
    s.e.periodos.poner(2026, 12, 'cerrado');
    if (ejercicio) s.e.periodos.poner(2026, 13, 'cerrado');
    const antes = deLaNota();

    const { reproceso } = await regenerar(s.e, 2027, 1);

    expect(reproceso).toMatchObject({ conError: 0 });
    expect(deLaNota()).toEqual(antes);
    const ids = [s.e.cuentasDeHechos.reversa.id, s.cuentas.otrosIngresos, s.cuentas.enProceso];
    expect(ids.map((id) => saldoDe(s.e, id))).toEqual([0, -112_000, 112_000]);
  });
});
