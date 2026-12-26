/**
 * Límite hacia atrás del día de entrega (dictamen del contador, 2026-12-26). La semana 0 empieza el 02/03/2026: se acepta
 * desde el 30/01/2026; la semana 1, desde el 06/02/2026.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  PERMISOS_DE_PAGOS,
  RUTA_DE_PAGOS,
  RUTA_DE_RETIROS,
  darCuentaBancaria,
  planillaAprobada,
} from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();

interface Empresa {
  cuenta: CuentaDePrueba;
  escenario: EscenarioDePlanilla;
  aprobador: ClienteApi;
  semana: number;
}

const conBancos = {} as Empresa;
const sinBancos = {} as Empresa;

async function prepararEmpresa(datos: { nombre: string; usuario: string; modulos: string[] }): Promise<Empresa> {
  const cuenta = await darDeAltaCuenta(entorno, datos);
  const escenario = await prepararPlanilla(cuenta);
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: datos.nombre,
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  return { cuenta, escenario, aprobador, semana: 0 };
}

const parametros = () =>
  comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);

beforeAll(async () => {
  await parametros();
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    ...{ clave: 'provision_indemnizacion_fiscal_pct', vigenteDesde: '2026-01-01' },
    ...{ valor: '8.3300', fuente: 'Acuerdo de prueba' },
  });
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  const modulos = ['terceros', 'planilla'];
  const banco = { nombre: 'Dia con bancos', usuario: 'propietariodiabanco', modulos: [...modulos, 'bancos'] };
  Object.assign(conBancos, await prepararEmpresa(banco));
  const solo = { nombre: 'Dia sin bancos', usuario: 'propietariodiasolo', modulos };
  Object.assign(sinBancos, await prepararEmpresa(solo));
});

afterAll(async () => {
  await parametros();
});

const nueva = (empresa: Empresa) =>
  planillaAprobada(empresa.cuenta, {
    ...{ escenario: empresa.escenario, aprobador: empresa.aprobador },
    semana: empresa.semana++,
  });

const sinBanco = (reciboIds: string[], cambios: Record<string, unknown>) =>
  sinBancos.cuenta.propietario.post(`${RUTA_DE_PAGOS}/sin-banco`, {
    recibos: reciboIds.map((reciboId) => ({ reciboId, constancia: 'firma' })),
    ...{ pagador: 'Encargada de la finca', ...cambios },
  });

const codigoDe = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;
const RECHAZO = 'dia_de_entrega_muy_anterior';
const ADELANTO = 'antes_del_inicio_de_la_planilla';

describe('efectivo sin banco', () => {
  it('un año mal escrito se rechaza y el día 31 se acepta con aviso', async () => {
    const { reciboId } = await nueva(sinBancos);

    const anio = await sinBanco([reciboId], { fecha: '2019-03-01' });
    const unDiaDeMas = await sinBanco([reciboId], { fechaDeEntrega: '2026-01-29' });
    const enElLimite = await sinBanco([reciboId], { fecha: '2026-01-30' });

    expect([codigoDe(anio), codigoDe(unDiaDeMas)]).toEqual([RECHAZO, RECHAZO]);
    expect(anio.cuerpo.error.mensaje).toBe(
      'La fecha 01/03/2019 es demasiado anterior a la planilla, que empieza el 02/03/2026. Se acepta desde el ' +
        '30/01/2026. Revise el día, el mes y el año. Si entregó dinero antes, regístrelo como anticipo.',
    );
    expect(enElLimite.estado, JSON.stringify(enElLimite.cuerpo)).toBe(201);
    expect(enElLimite.cuerpo.avisos).toContainEqual({
      codigo: ADELANTO,
      detalle:
        'El 30/01/2026 es anterior al inicio de la planilla (02/03/2026). Siga solo si de verdad se pagó por ' +
        'adelantado, por ejemplo vacaciones o aguinaldo.',
    });
  });

  it('con dos planillas manda la que empieza más tarde', async () => {
    const primera = await nueva(sinBancos);
    const segunda = await nueva(sinBancos);
    const [dos, tres] = [primera.reciboId, segunda.reciboId];

    const respuesta = await sinBanco([dos, tres], { fecha: '2026-02-01' });

    expect(codigoDe(respuesta)).toBe(RECHAZO);
    expect(respuesta.cuerpo.error.mensaje).toContain('que empieza el 16/03/2026');
  });
});

describe('transferencia, cheques y reparto de un retiro', () => {
  it('rechazan el año mal escrito con la misma regla', async () => {
    const { propietario } = conBancos.cuenta;
    const { reciboId } = await nueva(conBancos);
    await darCuentaBancaria(conBancos.cuenta, conBancos.escenario.trabajadorId);
    const { cuentaBancariaId, chequeraId } = await cuentaConChequera(propietario, 'Dia de entrega', '50000.00');
    const custodioUsuarioId = (await operadorDeLaCuenta(conBancos.cuenta)).usuarioId;
    const retiro = await propietario.post(RUTA_DE_RETIROS, {
      ...{ forma: 'cheque', chequeraId, monto: '100.00', custodioUsuarioId },
    });
    expect(retiro.estado, JSON.stringify(retiro.cuerpo)).toBe(201);
    const fecha = '2019-03-01';

    const transferencia = await propietario.post(`${RUTA_DE_PAGOS}/transferencia`, {
      ...{ reciboIds: [reciboId], cuentaBancariaId, fecha },
    });
    const cheques = await propietario.post(`${RUTA_DE_PAGOS}/cheques`, {
      ...{ cheques: [{ reciboId, chequeraId }], fecha },
    });
    const reparto = await propietario.post(`${RUTA_DE_RETIROS}/${retiro.cuerpo.id}/repartir`, {
      ...{ reciboIds: [reciboId], fecha },
    });

    expect([transferencia, cheques, reparto].map(codigoDe)).toEqual([RECHAZO, RECHAZO, RECHAZO]);
  });

  it('el reparto no admite una fecha anterior a la del retiro; el mismo día sí', async () => {
    const { propietario } = conBancos.cuenta;
    const { reciboId, netoCentavos } = await nueva(conBancos);
    const { chequeraId } = await cuentaConChequera(propietario, 'Antes del retiro', '50000.00');
    const custodioUsuarioId = (await operadorDeLaCuenta(conBancos.cuenta)).usuarioId;
    const retiro = await propietario.post(RUTA_DE_RETIROS, {
      ...{ forma: 'cheque', chequeraId, monto: (netoCentavos / 100).toFixed(2), custodioUsuarioId },
    });
    expect(retiro.estado, JSON.stringify(retiro.cuerpo)).toBe(201);
    const { id, fecha } = retiro.cuerpo as { id: string; fecha: string };
    const vispera = new Date(Date.parse(fecha) - 86_400_000).toISOString().slice(0, 10);
    const repartirEl = (dia: string) =>
      propietario.post(`${RUTA_DE_RETIROS}/${id}/repartir`, { reciboIds: [reciboId], fecha: dia });

    const antes = await repartirEl(vispera);
    const elMismoDia = await repartirEl(fecha);

    expect(antes.estado, JSON.stringify(antes.cuerpo)).toBe(400);
    expect(antes.cuerpo.error).toMatchObject({
      codigo: 'pago_anterior_al_retiro',
      mensaje: `El efectivo se retiró el ${fecha.split('-').reverse().join('/')}: no pudo pagarse antes.`,
    });
    expect(elMismoDia.estado, JSON.stringify(elMismoDia.cuerpo)).toBe(201);
  });
});
