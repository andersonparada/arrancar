/** CXC-DG-C, commit 3: sin Ventas y cobros, Planilla sigue igual y «Del dinero guardado» no se ofrece (MOD-VIS). */
import { expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_PAGOS, planillaAprobada } from './planilla-pagos.soporte.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();

it('pagar de lo guardado se rechaza sin nombrar el módulo, y el efectivo sin banco sigue igual', async () => {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'SoloPlanilla',
    usuario: 'propietariosoloplanilla',
    modulos: ['terceros', 'planilla'],
  });
  const escenario = await prepararPlanilla(cuenta);
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    ...{ nombres: 'Aprobador', apellidos: 'Solo' },
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  const { reciboId } = await planillaAprobada(cuenta, { escenario, semana: 0, aprobador });
  const pagar = (delDineroGuardado: boolean) =>
    cuenta.propietario.post(`${RUTA_DE_PAGOS}/sin-banco`, {
      ...{ recibos: [{ reciboId, constancia: 'firma' }], pagador: 'Caja', delDineroGuardado },
    });

  const respuesta = await pagar(true);

  expect(respuesta.cuerpo.error).toMatchObject({
    codigo: 'dinero_guardado_no_disponible',
    mensaje: 'Esa forma de pago no está disponible.',
  });
  expect((await pagar(false)).estado).toBe(201);
});
