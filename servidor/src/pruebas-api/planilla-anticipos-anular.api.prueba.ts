/**
 * Anular cuando el dinero ya salió es condonar (`docs/modulos/diseno-planilla.md` §31.4): un anticipo por pagar se anula
 * con solo `planilla.descuentos.anular`; uno entregado sin Bancos o una deuda con el patrono con saldo pide
 * `planilla.anticipos.condonar`, respeta la separación de funciones y deja `cerrar` con el saldo condonado; uno
 * pagado por Bancos revierte el movimiento.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { PERMISOS_BASE_DE_DESCUENTOS, crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
const VARIABLE = 'planilla.anticipos.separacion_de_funciones';
const MOTIVO = { motivo: 'El vale se entregó por error al trabajador' };
const BASE = [
  ...PERMISOS_BASE_DE_DESCUENTOS,
  'planilla.descuentos.ver',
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
    nombre: 'Anular anticipos',
    usuario: 'propietarioanularantic',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  condona = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Condona',
    permisos: [...BASE, 'planilla.anticipos.condonar', 'planilla.anticipos.pagar'],
  });
  sinCondonar = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Condonar',
    permisos: [...BASE, 'planilla.anticipos.pagar'],
  });
});

const fijar = (valor: 'bloquear' | 'avisar' | null) =>
  fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: VARIABLE, valor });

/** Un anticipo en efectivo sin banco, ya entregado (se registra con `avisar`). */
async function efectivoDe(cliente: ClienteApi): Promise<string> {
  await fijar('avisar');
  const registrado = await cliente.post('/api/planilla/anticipos', {
    trabajadorId: escenario.trabajadorId,
    monto: '300.00',
    forma: 'efectivo_sin_banco',
    constancia: 'firma',
    pagador: 'Caja de la finca',
  });
  if (registrado.estado !== 201) throw new Error(JSON.stringify(registrado.cuerpo));
  return registrado.cuerpo.descuento.id;
}

const anular = (cliente: ClienteApi, id: string) =>
  cliente.post(`/api/planilla/descuentos/${id}/anular`, { ...MOTIVO, causa: 'condonacion' });
const codigos = (cuerpo: { advertencias: Array<{ codigo: string }> }) => cuerpo.advertencias.map((a) => a.codigo);
const accionesDe = async (id: string) =>
  (await comoPropietario<{ accion: string }>(`select accion from core.auditoria where registro_id = $1`, [id])).map(
    (fila) => fila.accion,
  );
const condonadoDe = async (id: string) =>
  (
    await comoPropietario<{ anterior: { saldoCondonadoCentavos?: number } }>(
      `select anterior from core.auditoria where registro_id = $1 and accion = 'cerrar'`,
      [id],
    )
  )[0]?.anterior.saldoCondonadoCentavos;

describe('anular un anticipo por pagar (rama a)', () => {
  it('solo pide planilla.descuentos.anular: no salió dinero, es corregir una captura', async () => {
    await fijar('bloquear');
    const registrado = await cuenta.propietario.post('/api/planilla/anticipos', {
      trabajadorId: escenario.trabajadorId,
      monto: '300.00',
      forma: 'efectivo_sin_banco',
      constancia: 'firma',
      pagador: 'Caja de la finca',
    });
    const id = registrado.cuerpo.descuento.id;
    expect(registrado.cuerpo.descuento.estado).toBe('por_pagar');

    const anulado = await anular(sinCondonar, id);

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado', advertencias: [] });
    expect(await accionesDe(id)).not.toContain('cerrar');
  });
});

describe('anular un anticipo entregado sin Bancos (rama b)', () => {
  it('sin planilla.anticipos.condonar responde 403 anticipos_sin_permiso y no cambia nada', async () => {
    const id = await efectivoDe(cuenta.propietario);

    const respuesta = await anular(sinCondonar, id);

    expect(respuesta.estado).toBe(403);
    expect(respuesta.cuerpo.error.codigo).toBe('anticipos_sin_permiso');
    expect((await cuenta.propietario.get(`/api/planilla/descuentos/${id}`)).cuerpo.estado).toBe('vigente');
  });

  it.each(['avisar', 'bloquear'] as const)(
    'con %s otra persona con el permiso lo anula: auditoría cerrar y anular, con el saldo condonado y el aviso',
    async (valor) => {
      const id = await efectivoDe(cuenta.propietario);
      await fijar(valor);

      const respuesta = await anular(condona, id);

      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
      expect(respuesta.cuerpo.estado).toBe('anulado');
      expect(codigos(respuesta.cuerpo)).toEqual(['condonacion_puede_ser_salario']);
      expect(await condonadoDe(id)).toBe(30_000);
      expect(await accionesDe(id)).toEqual(expect.arrayContaining(['cerrar', 'anular']));
    },
  );

  it('con avisar quien lo registró lo anula con el aviso condona_quien_registro', async () => {
    const id = await efectivoDe(condona);

    const respuesta = await anular(condona, id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(codigos(respuesta.cuerpo)).toEqual(['condona_quien_registro', 'condonacion_puede_ser_salario']);
  });

  it('con bloquear quien lo registró no lo anula (422) y otra persona sí', async () => {
    const propio = await efectivoDe(condona);
    const ajeno = await efectivoDe(cuenta.propietario);
    await fijar('bloquear');

    const bloqueado = await anular(condona, propio);
    const permitido = await anular(condona, ajeno);

    expect(bloqueado.estado).toBe(422);
    expect(bloqueado.cuerpo.error.codigo).toBe('quien_registro_o_pago_no_condona');
    expect((await cuenta.propietario.get(`/api/planilla/descuentos/${propio}`)).cuerpo.estado).toBe('vigente');
    expect(permitido.estado).toBe(200);
  });

  it('una deuda con el patrono con saldo también pide el permiso y deja el saldo condonado', async () => {
    const deuda = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '20.00', montoTotal: '200.00' }),
    );

    const sin = await anular(sinCondonar, deuda.id);
    const con = await anular(condona, deuda.id);

    expect(sin.cuerpo.error.codigo).toBe('anticipos_sin_permiso');
    expect(con.estado, JSON.stringify(con.cuerpo)).toBe(200);
    expect(await condonadoDe(deuda.id)).toBe(20_000);
    await fijar(null);
  });
});
