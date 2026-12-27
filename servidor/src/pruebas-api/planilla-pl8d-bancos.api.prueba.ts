/**
 * PL-8d, hallazgos de la revisión (diseño de Planilla §37.17, puntos 1, 3 y 4): Bancos no anula solo un movimiento de un
 * abono o reintegro; el reintegro por Bancos respeta la aprobación; un anticipo con dinero devuelto no se anula.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { enTransaccionQueSeDeshace } from './soporte/como-aplicacion.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { esperarLigaDeOrigen } from './soporte/ligas-de-bancos.js';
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
const MOTIVO = 'Se registró por equivocación';
const REVISAR = { modulo: 'planilla', caso: 'revisar_en_planilla' };
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let soloBancos: ClienteApi;
let cuentaBancariaId: string;
let chequeraId: string;
let prestamo: string;

const configurar = (clave: string, valor: unknown) =>
  fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Hallazgos con Bancos',
    usuario: 'hallazgosconbancos',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  await configurar('planilla.anticipos.separacion_de_funciones', 'avisar');
  await configurar('planilla.provisiones.indemnizacion', 'ninguna');
  await configurar('planilla.descuentos.forma_de_reintegro', 'por_bancos');
  ({ cuentaBancariaId, chequeraId } = await cuentaConChequera(cuenta.propietario, 'Hallazgos', '50000.00'));
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Hallazgos',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  soloBancos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Solo',
    apellidos: 'Bancos',
    permisos: ['bancos.notas.ver', 'bancos.notas.anular', 'bancos.cheques.ver', 'bancos.cheques.anular'],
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

const reintegrar = (cambios: Record<string, unknown>) =>
  cuenta.propietario.post(`${RUTA}/${prestamo}/reintegros`, {
    monto: '20.00',
    motivo: 'Se descontó de más en la planilla',
    forma: 'transferencia',
    cuentaBancariaId,
    chequeraId,
    ...cambios,
  });

const anularEnBancos = async (quien: ClienteApi, movimientoId: string, tipo: 'notas' | 'cheques') => {
  const [cheque] = await comoPropietario<{ id: string }>('select id from bancos.cheques where movimiento_id = $1', [
    movimientoId,
  ]);
  return quien.post(`/api/bancos/${tipo}/${tipo === 'notas' ? movimientoId : cheque!.id}/anular`, { motivo: MOTIVO });
};

const movimientosDe = async (documentoId: string) =>
  comoPropietario<{ id: string }>('select id from bancos.movimientos where documento_de_origen_id = $1', [documentoId]);

async function rechazadoPorPlanilla(movimientoId: string, tipo: 'notas' | 'cheques'): Promise<void> {
  for (const quien of [cuenta.propietario, soloBancos]) {
    const respuesta = await anularEnBancos(quien, movimientoId, tipo);
    expect(respuesta.cuerpo.error, JSON.stringify(respuesta.cuerpo)).toMatchObject({
      codigo: 'movimiento_de_abono_o_reintegro',
      mensaje:
        'Este movimiento es de un abono o reintegro de Planilla. Anúlelo desde Planilla, en el descuento del trabajador',
    });
  }
}

describe('anular desde Bancos un movimiento de un abono o un reintegro', () => {
  it('el depósito de un abono se rechaza y desde Planilla sí se anula', async () => {
    const deuda = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '40.00', montoTotal: '100.00' }),
    );
    const abono = await cuenta.propietario.post(`${RUTA}/${deuda.id}/abonos`, {
      monto: '30.00',
      cuentaBancariaId,
      motivo: 'El trabajador devolvió el dinero',
    });
    expect(abono.estado, JSON.stringify(abono.cuerpo)).toBe(201);

    await rechazadoPorPlanilla(abono.cuerpo.movimientoId, 'notas');
    await esperarLigaDeOrigen(cuenta.propietario, abono.cuerpo.movimientoId, REVISAR);
    const anulado = await cuenta.propietario.post(`${RUTA}/${deuda.id}/abonos/${abono.cuerpo.id}/anular`, {
      motivo: MOTIVO,
    });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
  });

  it.each([
    ['transferencia', 'notas'],
    ['cheque', 'cheques'],
  ] as const)('el reintegro por %s se rechaza y desde Planilla sí se anula', async (forma, tipo) => {
    const reintegro = await reintegrar({ forma });
    expect(reintegro.estado, JSON.stringify(reintegro.cuerpo)).toBe(201);
    expect(reintegro.cuerpo.pendienteDePago).toBe(false);

    await rechazadoPorPlanilla(reintegro.cuerpo.movimientoId, tipo);
    await esperarLigaDeOrigen(cuenta.propietario, reintegro.cuerpo.movimientoId, REVISAR);
    const anulado = await cuenta.propietario.post(`${RUTA}/${prestamo}/reintegros/${reintegro.cuerpo.id}/anular`, {
      motivo: MOTIVO,
    });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
  });
});

describe('el reintegro por Bancos y la aprobación', () => {
  beforeAll(() =>
    fijarAprobaciones(entorno, cuenta.empresaId, {
      ...SIN_APROBACIONES,
      cheques: true,
      notas_de_debito: true,
      acumular_por: 'no',
      niveles: NIVELES_DE_PRUEBA,
    }),
  );
  afterAll(() => fijarAprobaciones(entorno, cuenta.empresaId, { ...SIN_APROBACIONES, niveles: null }));

  it.each(['transferencia', 'cheque'] as const)('por %s no se paga al momento ni se crea nada', async (forma) => {
    const antes = await cuenta.propietario.get(`${RUTA}/${prestamo}/abonos`);

    const rechazado = await reintegrar({ monto: '300.00', forma });

    expect(rechazado.cuerpo.error).toMatchObject({
      codigo: 'reintegro_requiere_aprobacion_en_bancos',
      mensaje: 'Bancos pide aprobación para este pago. Puede devolverlo con la próxima planilla',
    });
    expect((await cuenta.propietario.get(`${RUTA}/${prestamo}/abonos`)).cuerpo).toEqual(antes.cuerpo);
  });

  it('se puede devolver con la planilla y queda pendiente, sin movimiento de Bancos', async () => {
    const registrado = await reintegrar({ monto: '300.00', conLaPlanilla: true });

    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    expect(registrado.cuerpo).toMatchObject({ forma: 'en_planilla', movimientoId: null, pendienteDePago: true });
    expect(await movimientosDe(registrado.cuerpo.id)).toEqual([]);
    const lista = await cuenta.propietario.get(`${RUTA}/${prestamo}/abonos`);
    const enLista = lista.cuerpo.find((abono: { id: string }) => abono.id === registrado.cuerpo.id);
    expect(enLista.pendienteDePago).toBe(true);
  });

  it('si Bancos no pide aprobación para ese pago, el servidor no acepta la planilla y lo paga por Bancos', async () => {
    const rechazado = await reintegrar({ monto: '20.00', conLaPlanilla: true });
    const pagado = await reintegrar({ monto: '20.00' });

    expect(rechazado.cuerpo.error.codigo).toBe('reintegro_sin_aprobacion_pendiente');
    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(201);
    // Registrarlo y pagarlo en el acto lo hace la misma persona: con `avisar` queda el aviso (§37.23, punto 9).
    expect(pagado.cuerpo.advertencias.map(({ codigo }: { codigo: string }) => codigo)).toEqual(['registra_y_paga']);
  });
});

describe('registrar un reintegro con el cuerpo que arma la pantalla', () => {
  const comoLaPantalla = (medio: Record<string, string>) =>
    cuenta.propietario.post(`${RUTA}/${prestamo}/reintegros`, {
      monto: '1.00',
      fecha: null,
      motivo: 'Se descontó de más en la planilla',
      ...medio,
    });

  it('por transferencia, sin chequera ni referencia, y con cheque, sin cuenta', async () => {
    const transferencia = await comoLaPantalla({ forma: 'transferencia', cuentaBancariaId });
    const cheque = await comoLaPantalla({ forma: 'cheque', chequeraId });

    expect(transferencia.estado, JSON.stringify(transferencia.cuerpo)).toBe(201);
    expect(cheque.estado, JSON.stringify(cheque.cuerpo)).toBe(201);
  });
});

describe('anular un anticipo pagado por Bancos', () => {
  const anticipo = async () => {
    const registrado = await cuenta.propietario.post('/api/planilla/anticipos', {
      trabajadorId: escenario.trabajadorId,
      monto: '500.00',
      forma: 'transferencia',
      cuentaBancariaId,
    });
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    return registrado.cuerpo.descuento.id as string;
  };
  const anular = (id: string) => cuenta.propietario.post(`${RUTA}/${id}/anular`, { motivo: MOTIVO });

  it('con un abono vigente se rechaza; sin él se anula, y la base repite la regla', async () => {
    const id = await anticipo();
    const abono = await cuenta.propietario.post(`${RUTA}/${id}/abonos`, {
      monto: '200.00',
      cuentaBancariaId,
      motivo: 'El trabajador devolvió el dinero',
    });

    const rechazado = await anular(id);
    const directo = await enTransaccionQueSeDeshace({ cuentaId: cuenta.cuentaId }, async (conexion) => {
      await conexion.query(
        `select set_config('app.empresa_id', $1, true),
                set_config('app.alcance_total', 'empresas.localidades,planilla.grupos-de-pago', true)`,
        [cuenta.empresaId],
      );
      return conexion
        .query(
          `update planilla.descuentos_programados set estado = 'anulado', causa_del_cierre = 'anulacion', fecha_de_anulacion = current_date where id = $1`,
          [id],
        )
        .then(
          () => 'paso',
          (error: { code: string; message: string }) => `${error.code} ${error.message}`,
        );
    });
    await cuenta.propietario.post(`${RUTA}/${id}/abonos/${abono.cuerpo.id}/anular`, { motivo: MOTIVO });
    const anulado = await anular(id);

    expect(rechazado.cuerpo.error.codigo).toBe('anticipo_con_abonos');
    expect(directo).toBe('AR010 anticipo_con_abonos');
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
  });

  it('Bancos dice lo mismo del anticipo vigente, recuperado en parte o terminado (QA-R2)', async () => {
    const id = await anticipo();
    const [fila] = await comoPropietario<{ movimiento: string }>(
      'select movimiento_id as movimiento from planilla.descuentos_programados where id = $1',
      [id],
    );
    const recuperar = (monto: string) =>
      cuenta.propietario.post(`${RUTA}/${id}/abonos`, { monto, cuentaBancariaId, motivo: 'El trabajador lo devolvió' });
    const estado = async () => (await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo.estado;

    await esperarLigaDeOrigen(cuenta.propietario, fila!.movimiento, REVISAR);
    await recuperar('200.00');
    await esperarLigaDeOrigen(cuenta.propietario, fila!.movimiento, REVISAR);
    await recuperar('300.00');

    expect(await estado()).toBe('terminado');
    await esperarLigaDeOrigen(cuenta.propietario, fila!.movimiento, REVISAR);
    expect((await anular(id)).estado).toBe(422);
  });

  it('con parte ya condonada se rechaza', async () => {
    const id = await anticipo();
    // Un anticipo pagado ya no se corrige; la condonación registrada (p. ej. de antes de la regla) se pone como dueño.
    await comoPropietario(
      `insert into planilla.condonaciones (empresa_id, descuento_id, localidad_id, grupo_de_pago_id, origen, fecha, monto,
          motivo, tratamiento)
       select empresa_id, id, localidad_id, grupo_de_pago_id, 'corregir', '2026-03-09', 100, $2, 'solo_avisar'
         from planilla.descuentos_programados where id = $1`,
      [id, 'Se le perdona parte del anticipo'],
    );

    const rechazado = await anular(id);

    expect(rechazado.cuerpo.error).toMatchObject({
      codigo: 'anticipo_con_condonacion',
      mensaje: 'Parte de este anticipo ya se condonó; consulte a su contador',
    });
  });
});
