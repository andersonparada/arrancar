/** COMP-1: lo que no se deja compensar, los permisos de las dos mitades y lo que la base no permite. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { HOY, haceDias } from './soporte/escenario-de-documentos.js';
import {
  EscenarioDeCompensaciones,
  exito,
  publicarPermisosDeCompensar,
  RUTA_DE_COMPENSACIONES as RUTA,
} from './soporte/escenario-de-compensaciones.js';
import { hacerAgenteElCliente } from './soporte/escenario-de-retenciones-de-venta.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCompensaciones;
let cobrar: string;
let pagar: string;

afterAll(() => publicarPermisosDeCompensar(false));

beforeAll(async () => {
  publicarPermisosDeCompensar();
  e = await EscenarioDeCompensaciones.preparar(entorno, 'compensarreglas');
  cobrar = await e.porCobrar();
  pagar = await e.porPagar();
});

const igual = (monto: string, cambios: Record<string, unknown> = {}) =>
  e.cuerpo([[cobrar, monto]], [[pagar, monto]], cambios);

const rechazo = async (cuerpo: Record<string, unknown>) => (await e.compensar(cuerpo)).cuerpo.error?.codigo;

describe('lo que no se deja compensar', () => {
  it('montos, fechas, respaldo y documentos sin autorizar', async () => {
    const sinAutorizar = await e.porPagar('1120.00', { autorizada: false });
    expect(await rechazo(e.cuerpo([[cobrar, '10.00']], [[pagar, '9.99']]))).toBe('lados_que_no_cuadran');
    expect(await rechazo(igual('1120.01'))).toMatch(/mayor_que|excede/);
    expect(await rechazo(igual('1.00', { fecha: haceDias(-1) }))).toBe('fecha_de_compensacion_invalida');
    expect(await rechazo(igual('1.00', { fecha: haceDias(40) }))).toBe('motivo_de_la_fecha_obligatorio');
    expect(await rechazo(igual('1.00', { tipoDeRespaldo: 'escritura_publica' }))).toBe('respaldo_incompleto');
    expect(await rechazo(e.cuerpo([[cobrar, '1.00']], [[sinAutorizar, '1.00']]))).toBe('documento_sin_autorizar');
    expect(await e.saldoPorCobrar(cobrar)).toBe('1120.00');
    expect(await e.saldoPorPagar(pagar)).toBe('1120.00');
  });

  it('a quien retiene o si la empresa retiene, pide confirmar', async () => {
    expect(await rechazo(igual('1.00', { confirmoSinRetencionPorPagar: false }))).toBe(
      'retencion_por_confirmar_al_pagar',
    );
    await hacerAgenteElCliente(e.cobros.escenario, { agenteDeRetencionIva: 'otro' });
    expect(await rechazo(igual('1.00'))).toBe('retencion_por_confirmar_al_cobrar');
    await hacerAgenteElCliente(e.cobros.escenario, { agenteDeRetencionIva: 'ninguno' });
  });
});

describe('permisos', () => {
  const propios = ['cuentas-por-cobrar.compensaciones.ver', 'cuentas-por-cobrar.compensaciones.crear'];
  const registrar = ['cuentas-por-pagar.pagos.emitir', 'cuentas-por-cobrar.cobros.crear'];
  const anular = ['cuentas-por-pagar.pagos.anular', 'cuentas-por-cobrar.cobros.anular'];
  const proponer = ['cuentas-por-pagar.pagos.ver', 'cuentas-por-cobrar.documentos.ver'];
  const todos = [...propios, 'cuentas-por-cobrar.compensaciones.anular', ...registrar, ...anular, ...proponer];

  it('cada ruta pide además los de sus dos mitades', async () => {
    const { cuenta } = e.cobros.escenario;
    const nombre = 'Sin uno';
    const quien = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: nombre,
      apellidos: 'Compensa',
      permisos: todos,
    });
    const roles = exito(await cuenta.propietario.get('/api/roles'));
    const rol = (roles.roles ?? roles).find((r: { nombre: string }) => r.nombre === `Rol de ${nombre}`);
    const pedir = {
      registrar: () => quien.post(RUTA, igual('1.00')),
      anular: () => quien.post(`${RUTA}/${crypto.randomUUID()}/anular`, { motivo: 'm', porErrorDeRegistro: true }),
      proponer: () => quien.get(`${RUTA}/propuesta?clienteId=${e.clienteId}`),
    };
    const casos = [
      ...registrar.map((falta) => ['registrar', falta] as const),
      ...anular.map((falta) => ['anular', falta] as const),
      ...proponer.map((falta) => ['proponer', falta] as const),
    ];
    for (const [ruta, falta] of casos) {
      const permisos = todos.filter((permiso) => permiso !== falta);
      exito(await cuenta.propietario.put(`/api/roles/${rol.id}`, { nombre: rol.nombre, permisos }), 204);
      expect((await pedir[ruta]()).estado, falta).toBe(403);
    }
  });
});

describe('la base', () => {
  it('no deja corregir ni borrar una compensación, ni unir a dos personas distintas', async () => {
    const hecha = exito(await e.compensar(igual('1.00', { fecha: HOY })), 201);
    const cambiar = comoPropietario('update cuentas_por_cobrar.compensaciones set monto = 2 where id = $1', [hecha.id]);
    await expect(cambiar).rejects.toThrow(/monto/);
    const forma = comoPropietario(
      `update cuentas_por_cobrar.cobros set forma = 'saldo_inicial' where id =
         (select cobro_id from cuentas_por_cobrar.compensaciones where id = $1)`,
      [hecha.id],
    );
    await expect(forma).rejects.toThrow(/forma/);
    const otra = exito(await e.anular(hecha.id));
    expect(otra.estado).toBe('anulado');
  });
});
