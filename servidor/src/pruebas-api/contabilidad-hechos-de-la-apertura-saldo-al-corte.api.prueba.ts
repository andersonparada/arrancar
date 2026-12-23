/**
 * CT-ORI-c, C-1: la baja y la venta anteriores al inicio solo se anulan si al corte el activo no tenía costo ni
 * depreciación acumulada recogida por la apertura. Las pruebas comparten la empresa y van en orden.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { datosDeActivo } from './soporte/escenario-de-activos.js';
import * as auxiliar from './soporte/escenario-de-apertura-de-activos.js';
import { venta } from './soporte/escenario-de-bajas-de-activos.js';
import { ACTIVOS } from './soporte/escenario-de-divisiones.js';
import * as apertura from './soporte/escenario-de-hechos-de-la-apertura.js';

const entorno = usarEntornoApi();
const { exigir, diferencias } = auxiliar;
let empresa: auxiliar.EmpresaDeApertura;
const bajas = {} as Record<'baja' | 'venta' | 'mitadYMitad' | 'depreciado', string>;

/** Un activo en uso cuyos costos se capitalizan en los días que se pidan (null: hoy, después del corte). */
async function enUsoCon(
  datos: { fecha: string; uso: string; monto: string },
  capitalizados: Array<string | null>,
): Promise<string> {
  const { propietario } = empresa.cuenta;
  const creado = await propietario.post(ACTIVOS, datosDeActivo(empresa.claseId, { fechaDeAdquisicion: datos.fecha }));
  exigir(creado, 201);
  const id = creado.cuerpo.id as string;
  const costo = {
    contrapartida: 'compra_sin_factura',
    claseDeCosto: 'adquisicion',
    fecha: datos.fecha,
    monto: datos.monto,
    documentoDeSoporte: 'Factura',
  };
  for (const dia of capitalizados) {
    const nuevo = await propietario.post(`${ACTIVOS}/${id}/costos`, costo);
    exigir(nuevo, 201);
    if (dia)
      await comoPropietario('update activos_fijos.costos set creado_en = $2 where id = $1', [nuevo.cuerpo.id, dia]);
  }
  const uso = { fechaDeInicioDeUso: datos.uso, porcentajeFiscal: '20.00', vidaUtilContableMeses: 12 };
  exigir(await propietario.post(`${ACTIVOS}/${id}/poner-en-uso`, { ...uso, valorResidual: '0.00' }));
  return id;
}

const deAbril = { fecha: '2026-04-05', uso: '2026-04-10', monto: '500.00' };

async function vender(activoId: string): Promise<string> {
  const vendida = await empresa.cuenta.propietario.post(apertura.BAJAS, venta(activoId, { fecha: '2026-04-20' }));
  exigir(vendida, 201);
  return vendida.cuerpo.id as string;
}

/**
 * Un activo que no se da de baja: la apertura tiene algo que armar de Activos fijos. Con el reloj del servidor en abril,
 * su capitalización no arma al enlazar las cuentas una partida de hoy que repita la apertura.
 */
async function quedaUnoEnLaApertura(): Promise<void> {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-05T18:00:00Z') });
  try {
    await auxiliar.activoCon(empresa, { fecha: '2026-04-05', monto: '700.00' });
  } finally {
    vi.useRealTimers();
  }
}

beforeAll(async () => {
  empresa = await auxiliar.empresaDeApertura(entorno, { usuario: 'hechossaldo', desde: '2026-01-01' });
  const depreciado = await enUsoCon({ fecha: '2026-01-05', uso: '2026-01-10', monto: '1200.00' }, [null]);
  await auxiliar.cerrarMeses(empresa, '2026-01-01', '2026-02-01', '2026-03-01');
  const baja = await enUsoCon(deAbril, [null]);
  const vendido = await enUsoCon(deAbril, [null]);
  const mitadYMitad = await enUsoCon(deAbril, ['2026-04-05T12:00:00Z', null]);
  await quedaUnoEnLaApertura();
  bajas.depreciado = await apertura.darDeBaja(empresa, depreciado, '2026-04-20');
  bajas.baja = await apertura.darDeBaja(empresa, baja, '2026-04-20');
  bajas.venta = await vender(vendido);
  bajas.mitadYMitad = await apertura.darDeBaja(empresa, mitadYMitad, '2026-04-20');
  await apertura.iniciar(empresa);
  await auxiliar.armarApertura(empresa);
});

/**
 * Anula y comprueba que el auxiliar al 31 de mayo no cambia y que el mayor cuadra con él el día del inicio. Al 31 de mayo
 * el mayor está en cero (la apertura es del 1 de junio), así que sus diferencias son el auxiliar por cuenta.
 */
async function anulaSinCambiarElCorte(bajaId: string): Promise<void> {
  const antes = await diferencias(empresa, '2026-05-31');

  exigir(await apertura.anularBaja(empresa, bajaId));

  expect(await diferencias(empresa, '2026-05-31')).toEqual(antes);
  expect(await diferencias(empresa, apertura.INICIO)).toEqual([]);
}

const rechazada = (bajaId: string) => ({
  codigo: 'movimiento_incluido_en_la_apertura',
  dia: '20/04/2026',
  accion: () => apertura.anularBaja(empresa, bajaId),
});

describe('sin costo ni depreciación al corte se deshace', () => {
  it('la baja de un activo cuyo costo se capitalizó todo después', async () => {
    await anulaSinCambiarElCorte(bajas.baja);
  });

  it('la venta de un activo cuyo costo se capitalizó todo después', async () => {
    await anulaSinCambiarElCorte(bajas.venta);
  });
});

describe('con saldo al corte no se deshace', () => {
  it('la baja de un activo con un costo antes del corte y otro después', async () => {
    await apertura.rechaza(entorno, empresa, rechazada(bajas.mitadYMitad));
  });

  it('la baja de un activo con costo posterior pero con depreciación que recogió la apertura', async () => {
    const [cuotas] = await comoPropietario(
      `select sum(monto)::text as total from activos_fijos.cuotas
        where empresa_id = $1 and libro = 'contable' and vigente`,
      [empresa.cuenta.empresaId],
    );
    expect(cuotas).toEqual({ total: '300.00' });

    await apertura.rechaza(entorno, empresa, rechazada(bajas.depreciado));
  });
});
