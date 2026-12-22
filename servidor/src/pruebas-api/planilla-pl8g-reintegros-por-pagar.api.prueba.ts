/** PL-8g: el reintegro «por banco» que otra persona paga después; mientras tanto no cambia el saldo (§37.20). */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  RUTA_DE_DESCUENTOS as RUTA,
  crearDescuento,
  planillaConDias,
  prestamoDe,
} from './planilla-descuentos.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let pagador: ClienteApi;
let cuentaBancariaId: string;
let prestamo: string;

const configurar = (clave: string, valor: unknown) =>
  fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Reintegros por pagar',
    usuario: 'reintegrosporpagar',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  await configurar('planilla.anticipos.separacion_de_funciones', 'avisar');
  await configurar('planilla.provisiones.indemnizacion', 'ninguna');
  await configurar('planilla.descuentos.forma_de_reintegro', 'por_bancos');
  ({ cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, 'Reintegros', '50000.00'));
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Hallazgos',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  pagador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Paga',
    permisos: [
      ...PERMISOS_DE_PAGOS,
      'planilla.montos.ver',
      'planilla.descuentos.ver',
      'planilla.descuentos.pagar_reintegros',
    ],
  });
  prestamo = (
    await crearDescuento(cuenta.propietario, prestamoDe(escenario, { cuota: '400.00', montoTotal: '2000.00' }))
  ).id;
  const planilla = await planillaConDias(cuenta, { escenario, semana: 0 });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla}/aprobar`, {
    motivoBajoMinimo: 'Jornal de prueba bajo el mínimo',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
});

const registrarPorBanco = async (monto: string) =>
  cuenta.propietario.post(`${RUTA}/${prestamo}/reintegros`, {
    monto,
    motivo: 'Se descontó de más en la planilla',
    forma: 'por_banco',
  });
const pagar = (reintegroId: string, quien: ClienteApi = pagador) =>
  quien.post(`${RUTA}/${prestamo}/reintegros/${reintegroId}/pagar`, { forma: 'transferencia', cuentaBancariaId });
const ficha = async () => (await cuenta.propietario.get(`${RUTA}/${prestamo}`)).cuerpo;

describe('un reintegro por banco', () => {
  it('nace por pagar, no cambia el saldo y limita lo que aún se puede reintegrar', async () => {
    const antes = await ficha();

    const registrado = await registrarPorBanco('100.00');

    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    expect(registrado.cuerpo).toMatchObject({ estado: 'por_pagar', movimientoId: null, pendienteDePago: true });
    expect(await ficha()).toMatchObject({ saldo: antes.saldo, reintegradoPorPagar: '100.00' });
    expect(Number((await ficha()).maximoAReintegrar)).toBe(Number(antes.maximoAReintegrar) - 100);
    const excedido = await registrarPorBanco('350.00');
    expect(excedido.cuerpo.error.codigo).toBe('reintegro_excede_lo_descontado');
  });

  it('otra persona lo paga una sola vez y entonces sube el saldo', async () => {
    const { cuerpo } = await registrarPorBanco('50.00');
    const antes = await ficha();

    const pagado = await pagar(cuerpo.id);

    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(200);
    expect(pagado.cuerpo).toMatchObject({ estado: 'vigente', forma: 'transferencia' });
    expect(Number((await ficha()).saldo)).toBe(Number(antes.saldo) + 50);
    expect((await pagar(cuerpo.id)).cuerpo.error.codigo).toBe('reintegro_no_esta_por_pagar');
    const [fila] = await comoPropietario<{ pagado: boolean }>(
      `select pagado_por is not null and fecha_de_pago is not null as pagado
         from planilla.abonos_y_reintegros where id = $1`,
      [cuerpo.id],
    );
    expect(fila!.pagado).toBe(true);
  });

  it('anular uno por pagar no toca Bancos', async () => {
    const { cuerpo } = await registrarPorBanco('10.00');

    const anulado = await cuenta.propietario.post(`${RUTA}/${prestamo}/reintegros/${cuerpo.id}/anular`, {
      motivo: 'Se registró por equivocación',
    });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo.estado).toBe('anulado');
  });

  it('los reportes muestran lo que falta pagar y lo que la misma persona registró y pagó', async () => {
    await registrarPorBanco('15.00');
    const reporte = async (clave: string) => {
      const respuesta = await cuenta.propietario.get(`/api/planilla/reportes/${clave}`);
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
      return respuesta.cuerpo;
    };

    expect((await reporte('reintegros-por-pagar')).filas).toEqual(
      expect.arrayContaining([expect.objectContaining({ monto: '15.00' })]),
    );
    await reporte('registrado-y-pagado-por-la-misma-persona');
    await reporte('descuentos-condonados');
    await reporte('novedades-de-descuentos-sin-tomar');
  });
});
