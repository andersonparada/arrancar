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
let aprobador: ClienteApi;
let cuentaBancariaId: string;
let prestamo: string;
let deuda: string;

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
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Hallazgos',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar', 'planilla.planillas.anular'],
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
  deuda = (
    await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '100.00', montoTotal: '1000.00' }),
    )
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

const enElActo = (monto: string) =>
  cuenta.propietario.post(`${RUTA}/${prestamo}/reintegros`, {
    monto,
    motivo: 'Se descontó de más en la planilla',
    forma: 'transferencia',
    cuentaBancariaId,
  });
const SEPARACION = 'planilla.anticipos.separacion_de_funciones';
const terminar = (id: string) =>
  cuenta.propietario.post(`${RUTA}/${id}/terminar`, { motivo: 'Ya no se va a seguir descontando' });

describe('registrar un reintegro y pagarlo en el acto', () => {
  it('con la separación en bloquear se rechaza y solo se puede dejar por pagar', async () => {
    await configurar(SEPARACION, 'bloquear');

    const rechazado = await enElActo('1.00');

    expect(rechazado.cuerpo.error.codigo).toBe('reintegro_requiere_aprobacion_en_bancos');
    expect(rechazado.cuerpo.error.mensaje).toContain('Dejarlo por pagar');
    expect((await registrarPorBanco('1.00')).estado).toBe(201);
    await configurar(SEPARACION, 'avisar');
  });

  it('con avisar lo paga, avisa y deja el rastro autorizar', async () => {
    const respuesta = await enElActo('2.00');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.advertencias).toContainEqual(expect.objectContaining({ codigo: 'registra_y_paga' }));
    const rastro = await comoPropietario(
      `select 1 from core.auditoria where registro_id = $1 and accion = 'autorizar'
        and anterior ->> 'reintegroId' = $2`,
      [prestamo, respuesta.cuerpo.id],
    );
    expect(rastro).toHaveLength(1);
  });
});

describe('cerrar un descuento con un reintegro por pagar', () => {
  it('una deuda con el patrono ni se termina ni se anula', async () => {
    const registrado = await cuenta.propietario.post(`${RUTA}/${deuda}/reintegros`, {
      monto: '10.00',
      motivo: 'Se descontó de más en la planilla',
      forma: 'por_banco',
    });
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);

    expect((await terminar(deuda)).cuerpo.error.codigo).toBe('reintegro_por_pagar');
    const anulada = await cuenta.propietario.post(`${RUTA}/${deuda}/anular`, {
      motivo: 'Se quiere anular la deuda',
      causa: 'condonacion',
    });
    expect(['reintegro_por_pagar', 'descuento_con_aplicaciones']).toContain(anulada.cuerpo.error.codigo);
  });

  it('un préstamo de tercero sí se termina, avisa y el reintegro se paga después', async () => {
    const pendiente = await registrarPorBanco('100.00');

    const terminado = await terminar(prestamo);

    expect(terminado.estado, JSON.stringify(terminado.cuerpo)).toBe(200);
    expect(terminado.cuerpo.advertencias).toContainEqual({
      codigo: 'queda_reintegro_por_pagar',
      detalle: expect.stringContaining('Queda un reintegro por pagar de Q'),
    });
    const pagado = await pagar(pendiente.cuerpo.id);
    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(200);
  });
});

async function aprobarSemana(semana: number): Promise<string> {
  const planillaId = await planillaConDias(cuenta, { escenario, semana });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Jornal de prueba bajo el mínimo',
  });
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  return planillaId;
}

describe('las funciones que cuentan el reintegro por pagar', () => {
  it('no deja anular la planilla que lo respalda y el descuento no se da por cubierto', async () => {
    const { id } = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { cuota: '400.00', montoTotal: '800.00' }),
    );
    const segunda = await aprobarSemana(1);
    const registrado = await cuenta.propietario.post(`${RUTA}/${id}/reintegros`, {
      monto: '100.00',
      motivo: 'Se descontó de más en la planilla',
      forma: 'por_banco',
    });
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);

    const anulada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${segunda}/anular`, {
      motivo: 'Se aprobó por equivocación',
    });
    await aprobarSemana(2);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(422);
    expect(anulada.cuerpo.error.mensaje).toMatch(/reintegr/i);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo.estado).toBe('vigente');
  });
});

describe('el finiquito con un reintegro por pagar de un descuento vigente', () => {
  it('no se aprueba y dice a quién se le debe, sin decir de qué clase es', async () => {
    const fin = '2026-03-22';
    const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
      fechaDeFin: fin,
      causaDeFin: 'fin_de_plazo_u_obra',
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
    });
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    const creado = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: escenario.grupoDePagoId,
      desde: fin,
      hasta: fin,
    });
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${creado.cuerpo.id}/calcular`, {});
    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);

    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${creado.cuerpo.id}/aprobar`, {
      motivoBajoMinimo: 'Jornal de prueba bajo el mínimo',
    });

    expect(aprobada.cuerpo.error.codigo, JSON.stringify(aprobada.cuerpo)).toBe('finiquito_con_reintegro_por_pagar');
    expect(aprobada.cuerpo.error.mensaje).toContain('páselo a este finiquito');
    expect(aprobada.cuerpo.error.mensaje).not.toMatch(/embargo|préstamo|deuda/i);
  });
});
