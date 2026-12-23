/**
 * PL-8g (§37.29, 6, 9, 10 y 11): la corrección que espera el enlace de la caja, la fecha de anulación que no se mueve y
 * el aviso de bancarización en cada puerta.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  anularPorError,
  enlazarCuentas,
  entregarAnticipo,
  hechoDe,
  iniciarContabilidad,
  movimientosDeCaja,
  ok,
  otraPersona,
  prepararEmpresa,
  type Empresa,
} from './planilla-pl8g-correccion.soporte.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-07-15T18:00:00Z') });

const entorno = usarEntornoApi();
let empresa: Empresa;

beforeAll(async () => {
  empresa = await prepararEmpresa(entorno, 'enlaceyfechas', '2026-01-01');
  await iniciarContabilidad(empresa.cuenta, '2026-01-01', 'desde_la_carga');
});

const reporte = async (ruta: string) => {
  const respuesta = await empresa.cuenta.propietario.get(`/api/planilla/reportes/${ruta}`);
  ok(respuesta);
  return respuesta.cuerpo;
};
const anuladosEntre = async (desde: string, hasta: string) =>
  (await reporte(`descuentos-condonados?desde=${desde}&hasta=${hasta}`)).secciones.find(
    ({ clave }: { clave: string }) => clave === 'anulados',
  ).filas as { fecha: string }[];

describe('la corrección sin el enlace de la caja', () => {
  it('deja los dos hechos pendientes y, al enlazar y reprocesar, quedan las dos partidas', async () => {
    const [a, b] = [await otraPersona(empresa), await otraPersona(empresa)];
    const deA = await entregarAnticipo(empresa, a, { fecha: '2026-07-02' });
    const respuesta = await anularPorError(empresa.cuenta.propietario, {
      descuentoId: deA,
      a: { trabajadorId: b, fecha: '2026-07-02' },
    });
    ok(respuesta);
    const deB = respuesta.cuerpo.corregidoEnDescuentoId as string;

    const pendientes = [
      (await hechoDe('planilla.anticipo_anulado', deA))[0]!.estado,
      (await hechoDe('planilla.anticipo_pagado', deB))[0]!.estado,
    ];
    const sinEnlace = await comoPropietario(
      `select 1 from contabilidad.partidas where estado = 'contabilizada' and origen_documento_id = any($1::uuid[])`,
      [[deA, deB]],
    );
    await enlazarCuentas(empresa);
    ok(await empresa.cuenta.propietario.post('/api/contabilidad/hechos/reprocesar', {}));

    expect(pendientes).not.toContain('contabilizado');
    expect(sinEnlace).toEqual([]);
    const movimientos = await movimientosDeCaja(empresa, [deA, deB]);
    expect(movimientos.reduce((total, { centavos }) => total + centavos, 0)).toBe(-50_000);
    expect(movimientos).toHaveLength(3);
  });
});

describe('la fecha de la anulación', () => {
  it('sigue en julio aunque el descuento se toque en agosto, y la base no la deja cambiar', async () => {
    const a = await otraPersona(empresa);
    const deA = await entregarAnticipo(empresa, a, { fecha: '2026-07-02' });
    ok(await anularPorError(empresa.cuenta.propietario, { descuentoId: deA }));
    const enJulio = (await anuladosEntre('2026-07-01', '2026-07-31')).length;
    await comoPropietario(
      `update planilla.descuentos_programados set actualizado_en = '2026-08-20T18:00:00Z' where id = $1`,
      [deA],
    );

    expect((await anuladosEntre('2026-07-01', '2026-07-31')).length).toBe(enJulio);
    expect(enJulio).toBeGreaterThan(0);
    expect(await anuladosEntre('2026-08-01', '2026-08-31')).toEqual([]);
    await expect(
      comoPropietario(`update planilla.descuentos_programados set fecha_de_anulacion = '2026-08-20' where id = $1`, [
        deA,
      ]),
    ).rejects.toThrow('causa_del_cierre_fija');
    const otras = await reporte('registrado-y-pagado-por-la-misma-persona?desde=2026-07-01&hasta=2026-07-31');
    const seccion = otras.secciones.find(({ clave }: { clave: string }) => clave === 'condonado-o-anulado');
    expect(seccion.filas.length).toBeGreaterThan(0);
  });
});

const EFECTIVO = { forma: 'efectivo_sin_banco', pagador: 'Caja', constancia: 'firma' };
const codigosDe = (cuerpo: { advertencias: { codigo: string }[] }) => cuerpo.advertencias.map(({ codigo }) => codigo);

describe('la bancarización del efectivo', () => {
  const registrar = async (monto: string, pago: object = EFECTIVO) => {
    const trabajadorId = await otraPersona(empresa);
    const cuerpo = { trabajadorId, monto, ...pago };
    const respuesta = await empresa.cuenta.propietario.post('/api/planilla/anticipos', cuerpo);
    ok(respuesta);
    return respuesta.cuerpo;
  };

  it('avisa en el umbral y no un centavo antes, al registrar ya pagado', async () => {
    expect(codigosDe(await registrar('30000.00'))).toContain('bancarizacion_por_recibo');
    expect(codigosDe(await registrar('29999.99'))).not.toContain('bancarizacion_por_recibo');
  });

  it('avisa al pagar uno pendiente y al corregir a otra persona', async () => {
    const pendiente = await registrar('30000.00', {});
    const pagadora = await crearUsuarioConPermisos(entorno, empresa.cuenta, {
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

    const pagado = await pagadora.post(`/api/planilla/anticipos/${pendiente.descuento.id}/pagar`, EFECTIVO);

    ok(pagado);
    expect(codigosDe(pagado.cuerpo)).toContain('bancarizacion_por_recibo');
    const b = await otraPersona(empresa);
    const corregido = await anularPorError(empresa.cuenta.propietario, {
      descuentoId: pendiente.descuento.id,
      a: { trabajadorId: b, monto: '30000.00', fecha: '2026-07-15' },
    });
    ok(corregido);
    expect(codigosDe(corregido.cuerpo)).toContain('bancarizacion_por_recibo');
  });
});
