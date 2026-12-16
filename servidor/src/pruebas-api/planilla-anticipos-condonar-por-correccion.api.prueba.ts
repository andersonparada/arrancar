/**
 * Anular o editar un anticipo registrado por el formulario (ya entregado, sin movimiento de Bancos) o una deuda con el
 * patrono es condonar (`docs/modulos/diseno-planilla.md` §31.5): pide `planilla.anticipos.condonar`, el motivo y la
 * separación de funciones, y deja `saldoCondonadoCentavos` en la auditoría.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  PERMISOS_BASE_DE_DESCUENTOS,
  RUTA_DE_DESCUENTOS,
  crearDescuento,
  prestamoDe,
} from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
const VARIABLE = 'planilla.anticipos.separacion_de_funciones';
const MOTIVO = 'El vale se capturó por un monto equivocado';
const BASE = [
  ...PERMISOS_BASE_DE_DESCUENTOS,
  'planilla.descuentos.ver',
  'planilla.descuentos.crear',
  'planilla.descuentos.editar',
  'planilla.descuentos.anular',
  'planilla.montos.ver',
];
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let condona: ClienteApi;
let sinCondonar: ClienteApi;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Condonar por corrección',
    usuario: 'propietariocorreccion',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  condona = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Condona',
    permisos: [...BASE, 'planilla.anticipos.condonar'],
  });
  sinCondonar = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Condonar',
    permisos: BASE,
  });
});

const fijar = (valor: 'bloquear' | 'avisar' | null) =>
  fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: VARIABLE, valor });

const anticipoDe = (cambios: Record<string, unknown> = {}) =>
  prestamoDe(escenario, {
    clase: 'anticipo',
    cuota: '20.00',
    montoTotal: '100.00',
    autorizacionEscrita: false,
    ...cambios,
  });
const deudaDe = (cambios: Record<string, unknown> = {}) => anticipoDe({ clase: 'deuda_con_el_patrono', ...cambios });

const editar = (cliente: ClienteApi, datos: { id: string; cuerpo: Record<string, unknown> }) =>
  cliente.put(`${RUTA_DE_DESCUENTOS}/${datos.id}`, datos.cuerpo);
const codigos = (cuerpo: { advertencias: Array<{ codigo: string }> }) => cuerpo.advertencias.map((a) => a.codigo);
const entradaDe = async (id: string, accion: string) =>
  (
    await comoPropietario<{ anterior: { saldoCondonadoCentavos?: number } }>(
      `select anterior from core.auditoria where registro_id = $1 and accion = $2`,
      [id, accion],
    )
  )[0]?.anterior;

describe('anular un anticipo registrado por el formulario (vigente, sin Bancos)', () => {
  it('sin planilla.anticipos.condonar responde 403 anticipos_sin_permiso y no cambia nada', async () => {
    await fijar('avisar');
    const { id } = await crearDescuento(cuenta.propietario, anticipoDe());

    const respuesta = await sinCondonar.post(`${RUTA_DE_DESCUENTOS}/${id}/anular`, { motivo: MOTIVO });

    expect(respuesta.estado).toBe(403);
    expect(respuesta.cuerpo.error.codigo).toBe('anticipos_sin_permiso');
    expect((await cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${id}`)).cuerpo.estado).toBe('vigente');
  });

  it('con el permiso deja cerrar con el saldo condonado y los dos avisos', async () => {
    const { id } = await crearDescuento(condona, anticipoDe());

    const respuesta = await condona.post(`${RUTA_DE_DESCUENTOS}/${id}/anular`, { motivo: MOTIVO });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(codigos(respuesta.cuerpo)).toEqual(['condona_quien_registro', 'condonacion_puede_ser_salario']);
    expect(await entradaDe(id, 'cerrar')).toMatchObject({ saldoCondonadoCentavos: 10_000 });
  });
});

describe('bajar el monto total editando es condonar la diferencia', () => {
  it('sin planilla.anticipos.condonar responde 403 y el anticipo queda como estaba', async () => {
    await fijar('avisar');
    const { id } = await crearDescuento(cuenta.propietario, anticipoDe());

    const respuesta = await editar(sinCondonar, {
      id,
      cuerpo: anticipoDe({ montoTotal: '60.00', cuota: '12.00', motivo: MOTIVO }),
    });

    expect(respuesta.estado).toBe(403);
    expect(respuesta.cuerpo.error.codigo).toBe('anticipos_sin_permiso');
    expect((await cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${id}`)).cuerpo.montoTotal).toBe('100.00');
  });

  it('con el permiso exige el motivo y, con él, deja los avisos y la diferencia en la auditoría', async () => {
    const { id } = await crearDescuento(cuenta.propietario, anticipoDe());
    const baja = anticipoDe({ montoTotal: '60.00', cuota: '12.00' });

    const sinMotivo = await editar(condona, { id, cuerpo: baja });
    const respuesta = await editar(condona, { id, cuerpo: { ...baja, motivo: MOTIVO } });

    expect(sinMotivo.estado).toBe(400);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.montoTotal).toBe('60.00');
    expect(codigos(respuesta.cuerpo)).toEqual(['condonacion_puede_ser_salario']);
    expect(await entradaDe(id, 'corregir')).toMatchObject({ saldoCondonadoCentavos: 4_000 });
  });

  it('con bloquear quien lo registró no lo baja (422) y con avisar sí, con aviso', async () => {
    await fijar('bloquear');
    const { id } = await crearDescuento(condona, anticipoDe());
    const baja = anticipoDe({ montoTotal: '60.00', cuota: '12.00', motivo: MOTIVO });

    const bloqueado = await editar(condona, { id, cuerpo: baja });
    await fijar('avisar');
    const permitido = await editar(condona, { id, cuerpo: baja });

    expect(bloqueado.estado).toBe(422);
    expect(bloqueado.cuerpo.error.codigo).toBe('quien_registro_o_pago_no_condona');
    expect(codigos(permitido.cuerpo)).toEqual(['condona_quien_registro', 'condonacion_puede_ser_salario']);
  });

  it('una deuda con el patrono baja igual, con el permiso; subir el monto no pide nada', async () => {
    const { id } = await crearDescuento(cuenta.propietario, deudaDe());

    const sube = await editar(sinCondonar, { id, cuerpo: deudaDe({ montoTotal: '150.00', cuota: '30.00' }) });
    const baja = await editar(sinCondonar, {
      id,
      cuerpo: deudaDe({ montoTotal: '50.00', cuota: '10.00', motivo: MOTIVO }),
    });

    expect(sube.estado, JSON.stringify(sube.cuerpo)).toBe(200);
    expect(baja.estado).toBe(403);
  });

  it('un préstamo de tercero baja su monto sin condonar', async () => {
    const { id } = await crearDescuento(cuenta.propietario, prestamoDe(escenario));

    const respuesta = await editar(sinCondonar, { id, cuerpo: prestamoDe(escenario, { montoTotal: '50.00' }) });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(codigos(respuesta.cuerpo)).toEqual([]);
  });
});

describe('el monto total es obligatorio en lo condonable (§31.6 1)', () => {
  it.each([
    ['anticipo', anticipoDe],
    ['deuda con el patrono', deudaDe],
  ])('crear un/a %s sin monto total responde 422 monto_total_obligatorio', async (_nombre, hacer) => {
    const respuesta = await cuenta.propietario.post(RUTA_DE_DESCUENTOS, { ...hacer(), montoTotal: undefined });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('monto_total_obligatorio');
    expect(respuesta.cuerpo.error.detalles).toEqual({ campo: 'montoTotal' });
  });
});

describe('lo que la edición no deja hacer', () => {
  it('quitar el monto total de una deuda con el patrono responde 422 monto_total_no_se_quita', async () => {
    const { id } = await crearDescuento(cuenta.propietario, deudaDe());

    const respuesta = await editar(condona, { id, cuerpo: { ...deudaDe({ motivo: MOTIVO }), montoTotal: undefined } });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('monto_total_no_se_quita');
  });

  it('una cuota en 0 se rechaza en un anticipo y en una deuda', async () => {
    const anticipo = await crearDescuento(cuenta.propietario, anticipoDe());
    const deuda = await crearDescuento(cuenta.propietario, deudaDe());

    const a = await editar(condona, { id: anticipo.id, cuerpo: anticipoDe({ cuota: '0.00' }) });
    const d = await editar(condona, { id: deuda.id, cuerpo: deudaDe({ cuota: '0.00' }) });

    expect([a.estado, d.estado], JSON.stringify([a.cuerpo, d.cuerpo])).toEqual([400, 400]);
  });
});
