import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { auditoriaDe, cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_PAGOS, estadoDe, planillaAprobada } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();

interface Empresa {
  cuenta: CuentaDePrueba;
  escenario: EscenarioDePlanilla;
  aprobador: ClienteApi;
  semana: number;
}

const conBancos: Empresa = {} as Empresa;
const sinBancos: Empresa = {} as Empresa;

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

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (alta.estado !== 201) throw new Error(`Cifra: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  Object.assign(
    conBancos,
    await prepararEmpresa({
      nombre: 'Con bancos',
      usuario: 'propietariocheques',
      modulos: ['terceros', 'planilla', 'bancos'],
    }),
  );
  Object.assign(
    sinBancos,
    await prepararEmpresa({ nombre: 'Sin bancos', usuario: 'propietariosinbanco', modulos: ['terceros', 'planilla'] }),
  );
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

const nueva = (empresa: Empresa) =>
  planillaAprobada(empresa.cuenta, {
    escenario: empresa.escenario,
    semana: empresa.semana++,
    aprobador: empresa.aprobador,
  });

describe('pagar con cheque', () => {
  it('emite un cheque no negociable por recibo y deja la planilla pagada', async () => {
    const { planillaId, reciboId } = await nueva(conBancos);
    const { chequeraId } = await cuentaConChequera(conBancos.cuenta.propietario, 'Cheques de planilla', '50000.00');

    const respuesta = await conBancos.cuenta.propietario.post(`${RUTA_DE_PAGOS}/cheques`, {
      cheques: [{ reciboId, chequeraId }],
    });

    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo).toHaveLength(1);
    expect(respuesta.cuerpo[0]).toMatchObject({ forma: 'cheque', estado: 'vigente' });
    expect(await estadoDe(planillaId)).toEqual({ planilla: 'pagada', recibo: 'pagado' });
  });
});

describe('pagar en efectivo sin Bancos', () => {
  const cuerpo = (reciboId: string) => ({
    recibos: [{ reciboId, constancia: 'huella' }],
    pagador: 'Encargada de la finca',
  });

  it('registra quién paga y la constancia de cada persona, y deja el rastro', async () => {
    const { planillaId, reciboId } = await nueva(sinBancos);

    const respuesta = await sinBancos.cuenta.propietario.post(`${RUTA_DE_PAGOS}/sin-banco`, cuerpo(reciboId));

    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ forma: 'efectivo_sin_banco', pagador: 'Encargada de la finca' });
    expect(respuesta.cuerpo.recibos[0]).toMatchObject({ constancia: 'huella' });
    expect(respuesta.cuerpo.recibos[0].entregadoEn).not.toBeNull();
    expect(await estadoDe(planillaId)).toEqual({ planilla: 'pagada', recibo: 'pagado' });
    expect((await auditoriaDe(respuesta.cuerpo.id)).map((fila) => fila.accion)).toContain('pagar');
  });

  it('con Bancos activo no se permite, y sin Bancos no se permite transferir', async () => {
    const conBanco = await nueva(conBancos);
    const sinBanco = await nueva(sinBancos);

    const prohibido = await conBancos.cuenta.propietario.post(`${RUTA_DE_PAGOS}/sin-banco`, cuerpo(conBanco.reciboId));
    const sinModulo = await sinBancos.cuenta.propietario.post(`${RUTA_DE_PAGOS}/transferencia`, {
      reciboIds: [sinBanco.reciboId],
      cuentaBancariaId: crypto.randomUUID(),
    });

    expect(prohibido.cuerpo.error.codigo).toBe('pago_sin_banco_con_bancos_activo');
    expect(sinModulo.cuerpo.error.codigo).toBe('requiere_bancos');
  });
});
