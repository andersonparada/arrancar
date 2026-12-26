/**
 * CXC-DG-C, commit 3: sin Ventas y cobros, Planilla sigue igual y «Del dinero guardado» no se ofrece (MOD-VIS).
 * PAGO-EFECTIVO: sin Bancos, quien aprobó la planilla la paga en efectivo, con aviso y rastro.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { auditoriaDe } from './soporte/ordenes-de-bancos.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_PAGOS, planillaAprobada } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let semana = 0;

const nueva = () => planillaAprobada(cuenta, { escenario, semana: semana++, aprobador });
const pagar = (reciboId: string, delDineroGuardado: boolean, cliente: ClienteApi = cuenta.propietario) =>
  cliente.post(`${RUTA_DE_PAGOS}/sin-banco`, {
    ...{ recibos: [{ reciboId, constancia: 'firma' }], pagador: 'Caja', delDineroGuardado },
  });
const codigosDe = (respuesta: { cuerpo: { avisos: { codigo: string }[] } }) =>
  respuesta.cuerpo.avisos.map(({ codigo }) => codigo);
const autorizadas = async (pagoId: string) =>
  (await auditoriaDe(pagoId)).filter(({ accion }) => accion === 'autorizar');

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'SoloPlanilla',
    usuario: 'propietariosoloplanilla',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    ...{ nombres: 'Aprobador', apellidos: 'Solo' },
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar', 'planilla.pagos.pagar'],
  });
});

describe('pagar en efectivo sin Bancos ni Ventas y cobros', () => {
  it('lo guardado se rechaza sin nombrar el módulo; quien no aprobó paga sin aviso ni rastro', async () => {
    const { reciboId } = await nueva();

    const respuesta = await pagar(reciboId, true);

    expect(respuesta.cuerpo.error).toMatchObject({
      codigo: 'dinero_guardado_no_disponible',
      mensaje: 'Esa forma de pago no está disponible.',
    });
    const pago = await pagar(reciboId, false);
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    expect(codigosDe(pago)).not.toContain('aprobo_y_paga');
    expect(await autorizadas(pago.cuerpo.id)).toEqual([]);
  });

  it('quien aprobó también puede pagar, con aviso y la entrada «autorizar»', async () => {
    const { reciboId } = await nueva();

    const pago = await pagar(reciboId, false, aprobador);

    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    expect(codigosDe(pago)).toContain('aprobo_y_paga');
    expect(await autorizadas(pago.cuerpo.id)).toEqual([expect.objectContaining({ recurso: 'planilla.pagos' })]);
  });
});
