/** CXC-DG-C, M-1 contra PostgreSQL: un conteo de un mes cerrado no se ajusta y su saldo no cambia después. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  contado,
  guardadoAl,
  prepararGuardado,
  viajarA,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { P } from './ventas-y-cobros.soporte.js';

const CONTEOS = `/api/${P}/conteos-de-valores`;
const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'Cierre',
    modulos: ['terceros', 'cuentas-por-cobrar', 'contabilidad'],
    desde: '2027-01-02',
  });
  // En pasos, para que la sesión no venza.
  await viajarA('2027-01-31', [e.dueno]);
  await contado(e, 1000);
});

afterAll(() => {
  vi.useRealTimers();
});

/** Un período nace abierto: primero se crea y después se cierra. */
async function cerrarEnero(): Promise<void> {
  await comoPropietario(
    `insert into contabilidad.periodos (empresa_id, ejercicio, mes, desde, hasta)
     values ($1, 2027, 1, '2027-01-01', '2027-01-31') on conflict do nothing`,
    [e.cuenta.empresaId],
  );
  await comoPropietario(
    `update contabilidad.periodos set estado = 'cerrado', cerrado_en = now()
      where empresa_id = $1 and ejercicio = 2027 and mes = 1`,
    [e.cuenta.empresaId],
  );
}

async function contar() {
  const respuesta = await e.dueno.post(CONTEOS, { efectivo: '900.00' });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

const ajustar = (conteoId: string) =>
  e.dueno.post(`${CONTEOS}/${conteoId}/ajustes`, {
    ...{ tipo: 'faltante', destinoDelFaltante: 'perdida', motivo: 'Vuelto mal dado' },
  });

const efectivoAl = async (fecha: string) => (await guardadoAl(e, fecha)).efectivo;

describe('con el mes del conteo cerrado', () => {
  it('no se ajusta; se cuenta de nuevo y el saldo de enero no cambia, ni al anular después', async () => {
    const deEnero = await contar();
    await cerrarEnero();
    expect((await ajustar(deEnero)).cuerpo.error.codigo).toBe('mes_del_conteo_cerrado');
    expect(await efectivoAl('2027-01-31')).toBe('1000.00');

    await viajarA('2027-02-05', [e.dueno]);
    const ajustado = await ajustar(await contar());
    expect(ajustado.estado, JSON.stringify(ajustado.cuerpo)).toBe(201);
    expect(await efectivoAl('2027-01-31')).toBe('1000.00');
    expect(await efectivoAl('2027-02-05')).toBe('900.00');

    await viajarA('2027-02-06', [e.dueno]);
    const [ajuste] = ajustado.cuerpo.ajustes;
    const anulado = await e.dueno.post(`/api/${P}/ajustes-de-conteo/${ajuste.id}/anular`, { motivo: 'Apareció' });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await efectivoAl('2027-02-05')).toBe('900.00');
    expect(await efectivoAl('2027-02-06')).toBe('1000.00');
  });
});
