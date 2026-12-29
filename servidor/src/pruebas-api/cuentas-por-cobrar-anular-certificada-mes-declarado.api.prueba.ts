/**
 * FEL-C9: el mes se declaró entre pedir la anulación y confirmarla; la SAT ya la aceptó, así que se registra en su mes.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  anulaciones,
  comoQueda,
  darPorEntregadas,
  SOLICITUDES,
  trabajar,
} from './ventas-anular-certificada.soporte.js';
import {
  prepararConCertificador,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';
import { anular, auditoria, cerrarTurno } from './ventas-vcj8.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let motor: MotorDePrueba;

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'anulamesdeclarado');
});

beforeEach(async () => {
  await darPorEntregadas();
  motor = new MotorDePrueba();
});

async function venderCertificado() {
  const respuesta = await venderCertificada(e);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  await trabajar(motor);
  return respuesta.cuerpo as { id: string; total: string };
}

const pedirAnular = (venta: { id: string; total: string }) =>
  anular(e, venta, { solicita: e.dueno, cambios: { mercaderia: { volvio: true } } });

/** Declara el mes: con el control encendido, ya no se anula en él sin reabrirlo o sin registrar en su mes. */
async function declararElMes(): Promise<void> {
  await comoPropietario(
    `insert into libro_de_compras.periodos (empresa_id, periodo, estado, declarado_en, declarado_por)
     select $1, date_trunc('month', $2::date)::date, 'declarado', now(), id from core.usuarios limit 1
     on conflict (empresa_id, periodo) do update set estado = 'declarado', declarado_en = now(),
       declarado_por = excluded.declarado_por`,
    [e.cuenta.empresaId, HOY],
  );
  const encendido = await e.cuenta.propietario.post('/api/libro-de-compras/periodos/control/encender', {
    motivo: 'Ya se declaró',
  });
  expect(encendido.estado, JSON.stringify(encendido.cuerpo)).toBeLessThan(300);
}

/** Pide anular, declara el mes antes de que la SAT responda y manda registrar en su mes. @returns la venta. */
async function anularConElMesDeclarado(antesDeConfirmar: () => Promise<unknown> = async () => undefined) {
  const venta = await venderCertificado();
  expect((await pedirAnular(venta)).estado).toBe(200);
  await declararElMes();
  await antesDeConfirmar();
  await trabajar(motor);
  expect(await comoQueda(venta.id)).toMatchObject({ estado: 'vigente', documento: 'vigente', tramite: 'en_tramite' });
  const [solicitud] = await anulaciones(venta.id);
  const atascada = (await e.dueno.get(`${VENTAS}/${venta.id}`)).cuerpo.facturaElectronica.anulacion;
  expect(atascada).toMatchObject({ estado: 'en_tramite', atasco: { anuladaEnLaSat: true } });
  const pedido = await e.cuenta.propietario.post(`${SOLICITUDES}/${solicitud!.id}/registrar-en-su-mes`, {
    motivo: 'La SAT respondió después de declarar',
  });
  expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(204);
  await trabajar(motor);
  return venta;
}

async function motivosDelLibro(ventaId: string): Promise<(string | null)[]> {
  const [{ id }] = (await comoPropietario<{ id: string }>(
    `select c.documento_de_libro_id as id from cuentas_por_cobrar.ventas v
       join cuentas_por_cobrar.certificaciones_fel c on c.id = v.certificacion_id where v.id = $1`,
    [ventaId],
  )) as [{ id: string }];
  return (await auditoria(id)).map((entrada) => entrada.motivo);
}

describe('el mes se declaró entre pedir la anulación y confirmarla', () => {
  const CONSTANCIA = 'mes_declarado: La SAT respondió después de declarar';

  it('al registrarla en su mes se anula todo y el trámite queda hecho', async () => {
    const venta = await anularConElMesDeclarado();

    expect(await comoQueda(venta.id)).toMatchObject({ estado: 'anulada', documento: 'anulado', tramite: 'hecho' });
    expect(await motivosDelLibro(venta.id)).toContain(CONSTANCIA);
  });

  it('si además ya no se puede lo autorizado, la factura se anula en su mes y lo demás queda por completar', async () => {
    await comoPropietario('delete from libro_de_compras.periodos where empresa_id = $1', [e.cuenta.empresaId]);

    const venta = await anularConElMesDeclarado(() => cerrarTurno(e.turnoId));

    expect(await comoQueda(venta.id)).toMatchObject({
      ...{ estado: 'vigente', estado_sat: 'anulado', documento: 'anulado', tramite: 'por_completar' },
    });
    expect(await motivosDelLibro(venta.id)).toContain(CONSTANCIA);
  });
});
