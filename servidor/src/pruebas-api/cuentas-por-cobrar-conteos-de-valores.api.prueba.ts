/**
 * CXC-DG-C: el conteo a ciegas del dinero guardado y sus ajustes: la respuesta que no dice nada, el faltante, quién puede
 * ajustar, lo que ya no entra después de un sobrante, la anulación y sus eventos.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  COBROS,
  contado,
  guardadoAl,
  prepararGuardado,
  reporte,
  viajarA,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { P } from './ventas-y-cobros.soporte.js';

const CONTEOS = `/api/${P}/conteos-de-valores`;
const AJUSTES = `/api/${P}/ajustes-de-conteo`;
const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;

const eventos: Array<{ nombre: string; datos: Record<string, unknown> }> = [];
const NOMBRES = [
  'cuentas-por-cobrar.ajuste_de_conteo_registrado',
  'cuentas-por-cobrar.ajuste_de_conteo_anulado',
] as const;
const dejarDeEscuchar = NOMBRES.map((nombre) =>
  busEventos.suscribir(nombre, (datos) => void eventos.push({ nombre, datos: datos as never })),
);

async function contar(efectivo: string, quien: ClienteApi = e.dueno) {
  const respuesta = await quien.post(CONTEOS, { efectivo });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string; fecha: string; contadoEn: string };
}

const faltante = { tipo: 'faltante', destinoDelFaltante: 'perdida', motivo: 'Vuelto mal dado' };
const ajustar = (conteoId: string, cuerpo: object = faltante, quien: ClienteApi = e.dueno) =>
  quien.post(`${CONTEOS}/${conteoId}/ajustes`, cuerpo);

async function ajustado(conteoId: string, cuerpo: object = faltante, quien: ClienteApi = e.dueno) {
  const respuesta = await ajustar(conteoId, cuerpo, quien);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.ajustes as Array<{ id: string; hechoPorUnaSolaPersona: boolean }>;
}

const efectivoAl = async (fecha: string) => (await guardadoAl(e, fecha)).efectivo;

/** Un permiso más para la segunda persona del escenario: cada inicio de sesión cuenta para el límite del servidor. */
const darPermiso = (permiso: string) =>
  comoPropietario('insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) values ($1, $2, $3)', [
    ...[e.cuenta.cuentaId, e.autoriza.id, `${P}.${permiso}`],
  ]);

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'Conteos',
    modulos: ['terceros', 'cuentas-por-cobrar'],
    desde: '2026-12-05',
  });
  await contado(e, 600);
});

afterAll(() => {
  dejarDeEscuchar.forEach((dejar) => dejar());
  vi.useRealTimers();
});

describe('conteo a ciegas y ajuste', () => {
  it('sin su permiso no se cuenta ni se ajusta, y un conteo ajeno no existe', async () => {
    const sinPermiso = e.autoriza.cliente;
    expect((await sinPermiso.get(CONTEOS)).estado).toBe(403);
    expect((await sinPermiso.post(CONTEOS, { efectivo: '1.00' })).estado).toBe(403);
    expect((await ajustar(crypto.randomUUID(), faltante, sinPermiso)).estado).toBe(403);
    expect((await ajustar(crypto.randomUUID())).estado).toBe(404);
  });

  it('la respuesta es igual cuadre o no, y no admite fecha ni lo esperado', async () => {
    const cuadra = await contar('600.00');
    const noCuadra = await contar('450.00');
    for (const respuesta of [cuadra, noCuadra]) {
      expect(Object.keys(respuesta).sort()).toEqual(['contadoEn', 'fecha', 'id']);
    }
    for (const extra of [{ fecha: '2026-12-01' }, { efectivoEsperado: '450.00' }]) {
      expect((await e.dueno.post(CONTEOS, { efectivo: '450.00', ...extra })).estado).toBe(400);
    }
    await darPermiso('conteos-de-valores.ver');
    const sinCifras = (await e.autoriza.cliente.get(`${CONTEOS}/${noCuadra.id}`)).cuerpo;
    expect(sinCifras).toMatchObject({ efectivoContado: null, fecha: noCuadra.fecha });
    expect(sinCifras).not.toHaveProperty('efectivoEsperado');
    expect(sinCifras).not.toHaveProperty('diferencia');
    const conCifras = (await e.dueno.get(`${CONTEOS}/${noCuadra.id}`)).cuerpo;
    expect(conCifras).toMatchObject({ efectivoEsperado: '600.00', diferencia: '-150.00', ajustes: [] });
  });

  it('quien solo cuenta ve su monto y no el de otra persona, en la lista y en la ficha', async () => {
    await darPermiso('conteos-de-valores.crear');
    const delDueno = await contar('610.00');
    const suyo = await contar('615.00', e.autoriza.cliente);
    const montosQueVe = async (quien: ClienteApi) => {
      const { filas } = (await quien.get(CONTEOS)).cuerpo;
      const fichas = [delDueno.id, suyo.id].map(async (id) => (await quien.get(`${CONTEOS}/${id}`)).cuerpo);
      return {
        lista: filas.slice(0, 2).map((fila: { efectivoContado: string | null }) => fila.efectivoContado),
        fichas: (await Promise.all(fichas)).map((ficha) => ficha.efectivoContado),
      };
    };
    expect(await montosQueVe(e.autoriza.cliente)).toEqual({ lista: ['615.00', null], fichas: [null, '615.00'] });
    expect(await montosQueVe(e.dueno)).toEqual({ lista: ['615.00', '610.00'], fichas: ['610.00', '615.00'] });
  });

  it('estando solo ajusta el faltante, baja el saldo y anular lo devuelve', async () => {
    const { id } = await contar('450.00');
    const [ajuste] = await ajustado(id);
    expect(ajuste).toMatchObject({ tipo: 'faltante', monto: '150.00', hechoPorUnaSolaPersona: true });
    expect(await efectivoAl('2026-12-05')).toBe('450.00');
    expect((await ajustar(id)).cuerpo.error.codigo).toBe('conteo_ya_ajustado');
    const { movimientos } = (await reporte(e, '2026-12-05', '2026-12-05')).dineroGuardado;
    expect(movimientos).toContainEqual({ concepto: 'faltante', medio: 'efectivo', monto: '-150.00' });
    const anulado = await e.dueno.post(`${AJUSTES}/${ajuste!.id}/anular`, { motivo: 'Apareció' });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await efectivoAl('2026-12-05')).toBe('600.00');
    expect(eventos.map(({ nombre }) => nombre)).toEqual(NOMBRES);
    expect(eventos[1]!.datos).toMatchObject({ montoCentavos: 15000, fechaDeAnulacion: '2026-12-05' });
    const rastro = await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where recurso = 'cuentas-por-cobrar.ajustes-de-conteo' and registro_id = $1
       order by creado_en`,
      [ajuste!.id],
    );
    expect(rastro.map(({ accion }) => accion)).toEqual(['crear', 'anular']);
  });

  it('habiendo otra persona con el permiso, quien contó no ajusta y la otra sí', async () => {
    await darPermiso('ajustes-de-conteo.crear');
    const { id } = await contar('550.00');
    expect((await ajustar(id)).cuerpo.error.codigo).toBe('quien_conto_no_ajusta');
    const [ajuste] = await ajustado(id, faltante, e.autoriza.cliente);
    expect(ajuste!.hechoPorUnaSolaPersona).toBe(false);
  });

  it('con movimientos después del conteo hay que contar de nuevo', async () => {
    const { id } = await contar('500.00');
    await contado(e, 50);
    expect((await ajustar(id, faltante, e.autoriza.cliente)).cuerpo.error.codigo).toBe(
      'movimientos_despues_del_conteo',
    );
  });

  it('antes de un sobrante ajustado no entra una venta ni un cobro en efectivo', async () => {
    await viajarA('2026-12-07', [e.dueno, e.autoriza.cliente]);
    const { id } = await contar('700.00');
    await ajustado(id, { tipo: 'sobrante', motivo: 'Venta sin anotar' }, e.autoriza.cliente);
    expect(await efectivoAl('2026-12-07')).toBe('700.00');
    const cobro = await e.dueno.post(COBROS, {
      ...{ clienteId: e.clienteId, forma: 'directo', medio: 'efectivo', monto: '50.00', fecha: '2026-12-06' },
      ...{ anticipo: { naturaleza: 'bien' }, claseDelSaldoAFavor: 'pago_de_control' },
    });
    expect(cobro.cuerpo.error.codigo).toBe('dinero_ya_anotado_como_sobrante');
    await contado(e, 50);
  });
});
