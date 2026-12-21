/**
 * PL-8d (`docs/modulos/diseno-planilla.md` §37.14, decisión 12 de §37.11): `planilla.anticipos.separacion_de_funciones`
 * en los abonos en efectivo. Quien registró o pagó el descuento no registra el abono y quien registró un abono no lo anula;
 * con `avisar` se permite con aviso y la entrada `autorizar`, con `bloquear` no. El superacceso también se compara.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  PERMISOS_BASE_DE_DESCUENTOS,
  RUTA_DE_DESCUENTOS as RUTA,
  crearDescuento,
  prestamoDe,
} from './planilla-descuentos.soporte.js';
import { rastroDe } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
const VARIABLE = 'planilla.anticipos.separacion_de_funciones';
const MOTIVO = 'El trabajador devolvió el dinero';
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let abonador: ClienteApi;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de separación de abonos'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de separación de abonos',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Separación de abonos',
    usuario: 'propietarioseparacion',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  abonador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Abona',
    permisos: [
      ...PERMISOS_BASE_DE_DESCUENTOS,
      'planilla.descuentos.ver',
      'planilla.montos.ver',
      'planilla.anticipos.abonar',
    ],
  });
});

afterEach(async () => {
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: VARIABLE, valor: null });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de separación de abonos'`, []);
});

const deudaDe = (cliente: ClienteApi = cuenta.propietario) =>
  crearDescuento(
    cliente,
    prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '40.00', montoTotal: '100.00' }),
  );
const abonar = (cliente: ClienteApi, descuentoId: string) =>
  cliente.post(`${RUTA}/${descuentoId}/abonos`, { monto: '10.00', recibidoPor: 'Marta López', motivo: MOTIVO });
const anular = (cliente: ClienteApi, descuentoId: string, abonoId: string) =>
  cliente.post(`${RUTA}/${descuentoId}/abonos/${abonoId}/anular`, { motivo: 'Se anotó dos veces' });
const obtener = async (id: string) => (await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo;
const codigos = (cuerpo: { advertencias: { codigo: string }[] }) => cuerpo.advertencias.map((a) => a.codigo);
const autorizaciones = async (id: string) =>
  (await rastroDe('planilla.descuentos', id)).filter((e) => e.accion === 'autorizar');
const fijar = (valor: string | null) => fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: VARIABLE, valor });

describe('registrar un abono en efectivo', () => {
  it('otra persona abona sin aviso ni rastro, con cualquier valor', async () => {
    for (const valor of [null, 'avisar', 'bloquear']) {
      await fijar(valor);
      const descuento = await deudaDe();

      const respuesta = await abonar(abonador, descuento.id);

      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
      expect(respuesta.cuerpo.advertencias).toEqual([]);
      expect(await autorizaciones(descuento.id)).toEqual([]);
    }
  });

  it('con avisar (por omisión) quien registró el descuento abona con aviso y rastro', async () => {
    const descuento = await deudaDe();

    const respuesta = await abonar(cuenta.propietario, descuento.id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(codigos(respuesta.cuerpo)).toEqual(['abona_quien_registro_o_pago']);
    const [entrada, ...otras] = await autorizaciones(descuento.id);
    expect(otras).toEqual([]);
    expect(entrada!.anterior).toMatchObject({ conflicto: 'abona_quien_registro_o_pago' });
    expect(entrada!.anterior.usuarioId).toBe(entrada!.anterior.registroElDescuento);
    expect(await obtener(descuento.id)).toMatchObject({ abonado: '10.00' });
  });

  it('con bloquear responde 422 sin decir quién y no deja abono ni rastro', async () => {
    await fijar('bloquear');
    const descuento = await deudaDe();

    const respuesta = await abonar(cuenta.propietario, descuento.id);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('abona_quien_registro_o_pago');
    expect(respuesta.cuerpo.error.mensaje).not.toContain(cuenta.usuario);
    expect(await obtener(descuento.id)).toMatchObject({ abonado: '0.00', saldo: '100.00' });
    expect(await autorizaciones(descuento.id)).toEqual([]);
  });

  it('el superacceso también se compara: quien registró como soporte no abona con bloquear', async () => {
    await fijar('bloquear');
    const descuento = await deudaDe(entorno.soporte);

    const respuesta = await abonar(entorno.soporte, descuento.id);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('abona_quien_registro_o_pago');
  });
});

describe('anular un abono en efectivo', () => {
  const conAbono = async () => {
    const descuento = await deudaDe();
    const abono = (await abonar(abonador, descuento.id)).cuerpo as { id: string };
    return { descuento, abono };
  };

  it('otra persona lo anula sin aviso, también con bloquear', async () => {
    await fijar('bloquear');
    const { descuento, abono } = await conAbono();

    const respuesta = await anular(cuenta.propietario, descuento.id, abono.id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.advertencias).toEqual([]);
    expect(await autorizaciones(descuento.id)).toEqual([]);
  });

  it('con avisar quien lo registró lo anula con aviso y rastro', async () => {
    const { descuento, abono } = await conAbono();

    const respuesta = await anular(abonador, descuento.id, abono.id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(codigos(respuesta.cuerpo)).toEqual(['anula_quien_abono']);
    const [entrada] = await autorizaciones(descuento.id);
    expect(entrada!.anterior).toMatchObject({ conflicto: 'anula_quien_abono' });
    expect(entrada!.anterior.usuarioId).toBe(entrada!.anterior.registroElAbono);
  });

  it('con bloquear responde 422 y el abono sigue vigente', async () => {
    await fijar('bloquear');
    const { descuento, abono } = await conAbono();

    const respuesta = await anular(abonador, descuento.id, abono.id);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('anula_quien_abono');
    expect(await obtener(descuento.id)).toMatchObject({ abonado: '10.00', saldo: '90.00' });
    expect(await autorizaciones(descuento.id)).toEqual([]);
  });
});
