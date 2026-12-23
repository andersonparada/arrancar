/**
 * PL-8g (§37.27, 3): Bancos activado a medio camino. Un anticipo en efectivo entregado antes se corrige a «se lo llevó
 * otra persona» con Bancos activo: el correcto queda en efectivo sin banco y la caja de la corrección queda en cero.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { cargarAnticipo } from './planilla-anticipos-cargados.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import {
  anularPorError,
  enlazarCuentas,
  entregarAnticipo,
  iniciarContabilidad,
  ok,
  otraPersona,
  prepararEmpresa,
  saldosDe,
  separacion,
  type Empresa,
} from './planilla-pl8g-correccion.soporte.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-07-15T18:00:00Z') });

const entorno = usarEntornoApi();
let empresa: Empresa;

beforeAll(async () => {
  empresa = await prepararEmpresa(entorno, 'bancosamedias', '2026-01-01');
  await iniciarContabilidad(empresa.cuenta, '2026-01-01', 'desde_la_carga');
  await enlazarCuentas(empresa);
});

async function bancos(activo: boolean): Promise<void> {
  const url = `/api/plataforma/cuentas/${empresa.cuenta.cuentaId}/modulos/bancos`;
  ok(await (activo ? entorno.soporte.put(url) : entorno.soporte.delete(url)));
}

/** Un anticipo de Q500 entregado en efectivo cuando Bancos aún no estaba activo. */
async function entregadoSinBancos() {
  await bancos(false);
  const [a, b] = [await otraPersona(empresa), await otraPersona(empresa)];
  const deA = await entregarAnticipo(empresa, a, { fecha: '2026-07-02' });
  await bancos(true);
  return { a, b, deA };
}

async function corregir(deA: string, b: string, monto = '500.00') {
  const pedido = { descuentoId: deA, a: { trabajadorId: b, monto, fecha: '2026-07-02' } };
  return anularPorError(empresa.cuenta.propietario, pedido);
}

const codigosDe = (respuesta: { cuerpo: { advertencias: { codigo: string }[] } }) =>
  respuesta.cuerpo.advertencias.map(({ codigo }) => codigo);

const movimientosDeBancos = async () =>
  (
    await comoPropietario<{ total: number }>(
      'select count(*)::int as total from bancos.movimientos where empresa_id = $1',
      [empresa.cuenta.empresaId],
    )
  )[0]!.total;

describe('corregir con Bancos activo un efectivo entregado sin banco', () => {
  it('A queda en cero, B debe Q500, la caja en cero, sin movimiento en Bancos y con la fecha real', async () => {
    const { a, b, deA } = await entregadoSinBancos();
    const antes = await movimientosDeBancos();

    const respuesta = await corregir(deA, b);

    ok(respuesta);
    expect(codigosDe(respuesta)).not.toContain('efectivo_vuelve_a_la_caja');
    const deB = respuesta.cuerpo.corregidoEnDescuentoId as string;
    const saldos = await saldosDe(empresa, [deA, deB], [a, b]);
    expect(saldos).toEqual({ porCobrar: [0, 50_000], caja: -50_000, otrasCuentas: 0 });
    expect(await movimientosDeBancos()).toBe(antes);
    const [entrega] = await comoPropietario<{ dia: string; forma: string; constancia: string }>(
      `select (entregado_en at time zone 'America/Guatemala')::date::text as dia, forma, constancia
         from planilla.entregas_de_anticipos where descuento_id = $1`,
      [deB],
    );
    expect(entrega).toEqual({ dia: '2026-07-02', forma: 'efectivo_sin_banco', constancia: 'firma' });
    const [rastro] = await comoPropietario<{ correccion: string }>(
      `select anterior->>'correccion' as correccion from core.auditoria where registro_id = $1 and accion = 'autorizar'`,
      [deB],
    );
    expect(rastro!.correccion).toBe('efectivo_sin_banco_con_bancos_activo');
  });

  it('con Q400 vuelven Q100 a la caja y avisa qué hacer con el efectivo', async () => {
    const { a, b, deA } = await entregadoSinBancos();

    const respuesta = await corregir(deA, b, '400.00');

    ok(respuesta);
    expect(codigosDe(respuesta)).toEqual(expect.arrayContaining(['diferencia_en_caja', 'efectivo_vuelve_a_la_caja']));
    const saldos = await saldosDe(empresa, [deA, respuesta.cuerpo.corregidoEnDescuentoId as string], [a, b]);
    expect(saldos).toEqual({ porCobrar: [0, 40_000], caja: -40_000, otrasCuentas: 0 });
  });

  it('«No salió» también avisa', async () => {
    const { deA } = await entregadoSinBancos();

    const respuesta = await anularPorError(empresa.cuenta.propietario, { descuentoId: deA });

    ok(respuesta);
    expect(codigosDe(respuesta)).toContain('efectivo_vuelve_a_la_caja');
  });

  it('con Q600 se rechaza y A sigue igual', async () => {
    const { b, deA } = await entregadoSinBancos();

    const respuesta = await corregir(deA, b, '600.00');

    expect(respuesta.cuerpo.error.codigo).toBe('anticipo_correcto_invalido');
    const ficha = await empresa.cuenta.propietario.get(`/api/planilla/descuentos/${deA}`);
    expect(ficha.cuerpo).toMatchObject({ estado: 'vigente', anuladoPorError: false });
  });

  it('en cadena de A a B y a C, solo C queda debiendo', async () => {
    const { a, b, deA } = await entregadoSinBancos();
    const primera = await corregir(deA, b);
    ok(primera);
    const deB = primera.cuerpo.corregidoEnDescuentoId as string;
    const c = await otraPersona(empresa);

    const segunda = await corregir(deB, c);

    ok(segunda);
    const documentos = [deA, deB, segunda.cuerpo.corregidoEnDescuentoId as string];
    const saldos = await saldosDe(empresa, documentos, [a, b, c]);
    expect(saldos).toEqual({ porCobrar: [0, 0, 50_000], caja: -50_000, otrasCuentas: 0 });
  });

  it('con bloquear corrige una persona que no lo registró y queda el rastro', async () => {
    const { b, deA } = await entregadoSinBancos();
    const otro = await crearUsuarioConPermisos(entorno, empresa.cuenta, {
      nombres: 'Quien',
      apellidos: 'Corrige',
      permisos: [
        'planilla.montos.ver',
        'planilla.descuentos.ver',
        'planilla.descuentos.anular',
        'planilla.anticipos.condonar',
        'planilla.anticipos.pagar',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });
    await separacion(empresa, 'bloquear');

    const respuesta = await anularPorError(otro, {
      descuentoId: deA,
      a: { trabajadorId: b, fecha: '2026-07-02' },
    });
    await separacion(empresa, 'avisar');

    ok(respuesta);
    const rastros = await comoPropietario(
      `select 1 from core.auditoria where registro_id = $1 and accion = 'autorizar'`,
      [respuesta.cuerpo.corregidoEnDescuentoId as string],
    );
    expect(rastros).toHaveLength(1);
  });
});

describe('lo que la excepción no abre', () => {
  it('un anticipo nuevo y el pago de uno pendiente en efectivo sin banco se siguen rechazando', async () => {
    await bancos(true);
    const a = await otraPersona(empresa);
    const { propietario } = empresa.cuenta;
    const efectivo = { forma: 'efectivo_sin_banco', pagador: 'Caja', constancia: 'firma' };

    const nuevo = await propietario.post('/api/planilla/anticipos', { trabajadorId: a, monto: '100.00', ...efectivo });
    const pendiente = await propietario.post('/api/planilla/anticipos', { trabajadorId: a, monto: '100.00' });
    ok(pendiente);
    const otro = await crearUsuarioConPermisos(entorno, empresa.cuenta, {
      nombres: 'Tesorera',
      apellidos: 'Paga',
      permisos: [
        'planilla.montos.ver',
        'planilla.descuentos.ver',
        'planilla.anticipos.pagar',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });
    const pago = await otro.post(`/api/planilla/anticipos/${pendiente.cuerpo.descuento.id}/pagar`, efectivo);

    expect(nuevo.cuerpo.error.codigo).toBe('pago_sin_banco_con_bancos_activo');
    expect(pago.cuerpo.error.codigo).toBe('pago_sin_banco_con_bancos_activo');
  });

  it('un original pagado por Bancos no entra', async () => {
    await bancos(true);
    const [a, b] = [await otraPersona(empresa), await otraPersona(empresa)];
    const { propietario } = empresa.cuenta;
    const { chequeraId } = await cuentaConChequera(propietario, 'Operación', '5000.00');
    const pagado = await propietario.post('/api/planilla/anticipos', {
      trabajadorId: a,
      monto: '500.00',
      forma: 'cheque',
      chequeraId,
    });
    ok(pagado);

    const respuesta = await corregir(pagado.cuerpo.descuento.id as string, b);

    expect(respuesta.cuerpo.error.codigo).toBe('registro_por_error_solo_en_deudas');
  });

  it('un registro antiguo sin forma de pago entra solo si publicó su salida', async () => {
    await bancos(true);
    const [a, b] = [await otraPersona(empresa), await otraPersona(empresa)];
    const { id } = await cargarAnticipo(empresa.cuenta.propietario, {
      trabajadorId: a,
      clase: 'anticipo',
      forma: 'cuota',
      cuota: '100.00',
      montoTotal: '500.00',
      fechaDeInicio: '2026-07-01',
    });
    await comoPropietario(
      `update planilla.descuentos_programados set fecha_de_entrega_anterior = null, vale_de_entrega_anterior = null
        where id = $1`,
      [id],
    );
    const pedido = { descuentoId: id, a: { trabajadorId: b, fecha: '2026-07-01' } };

    const sinSalida = await anularPorError(empresa.cuenta.propietario, pedido);
    await comoPropietario(
      `insert into core.registro_de_eventos (id, cuenta_id, empresa_id, nombre, version, datos, ocurrido_en)
       values (gen_random_uuid(), $1, $2, 'planilla.anticipo_pagado', 1, jsonb_build_object('descuentoId', $3::text), now())`,
      [empresa.cuenta.cuentaId, empresa.cuenta.empresaId, id],
    );
    const conSalida = await anularPorError(empresa.cuenta.propietario, pedido);

    expect(sinSalida.cuerpo.error.codigo).toBe('pago_sin_banco_con_bancos_activo');
    ok(conSalida);
  });
});
