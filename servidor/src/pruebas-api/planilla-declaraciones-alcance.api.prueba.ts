import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import {
  MES,
  RUTA_DE_DECLARACIONES,
  RUTA_DEL_ISR,
  afiliadoConSueldoMensual,
  inscribirEnElIgss,
  planillaDeMarzo,
} from './planilla-declaraciones.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

/**
 * PL-10d: las cifras de la declaración y del ISR son de toda la empresa; quien no ve todas las localidades y todos los
 * grupos de pago no las ve ni actúa sobre ellas (`planilla.declaraciones.con_alcance_parcial` = `ocultar`).
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let completo: ClienteApi;
let porLocalidad: ClienteApi;
let porGrupo: ClienteApi;
let declaracionId: string;
let cuentaBancariaId: string;
let pagoDeIsrId: string;

const TODOS_LOS_GRUPOS = 'planilla.grupos-de-pago.ver-todos';
const TODAS_LAS_LOCALIDADES = 'empresas.localidades.ver-todas';
const ACCIONES = ['ver', 'preparar', 'presentar', 'pagar', 'anular'].map((a) => `planilla.declaraciones.${a}`);
const NOTA = expect.objectContaining({ codigo: 'declaraciones_con_alcance_parcial' });
const motivo = { motivo: 'Se declaró con una cifra mal' };

const usuario = (nombres: string, permisos: string[]) =>
  crearUsuarioConPermisos(entorno, cuenta, {
    nombres,
    apellidos: 'Del alcance',
    permisos: ['planilla.montos.ver', 'planilla.planillas.ver', ...ACCIONES, ...permisos],
  });

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Alcance de declaraciones',
    usuario: 'propietarioalcancedeclara',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await inscribirEnElIgss(cuenta);
  completo = await usuario('Completo', [TODOS_LOS_GRUPOS, TODAS_LAS_LOCALIDADES, 'planilla.planillas.aprobar']);
  porLocalidad = await usuario('Sin localidades', [TODOS_LOS_GRUPOS]);
  porGrupo = await usuario('Sin grupos', [TODAS_LAS_LOCALIDADES]);
  // El ISR se cuenta por devengo (marzo): los recibos de la prueba no se pagan.
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.isr.mes_de_retencion',
    valor: 'devengo',
  });
  await planillaDeMarzo(cuenta, {
    escenario: await afiliadoConSueldoMensual(cuenta, { n: 41, numeroDeAfiliacion: null }),
    aprobador: completo,
  });
  cuentaBancariaId = (await cuentaConChequera(cuenta.propietario, 'Cuenta de cuotas', '50000.00')).cuentaBancariaId;
  const preparada = await completo.post(RUTA_DE_DECLARACIONES, { mes: MES });
  expect(preparada.estado, JSON.stringify(preparada.cuerpo)).toBe(201);
  declaracionId = preparada.cuerpo.id;
  const pago = await completo.post(RUTA_DEL_ISR, { mes: MES, cuentaBancariaId });
  expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
  pagoDeIsrId = pago.cuerpo.id;
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

const acciones = (cliente: ClienteApi) => {
  const base = `${RUTA_DE_DECLARACIONES}/${declaracionId}`;
  return Promise.all([
    cliente.post(RUTA_DE_DECLARACIONES, { mes: '2026-02-01' }),
    cliente.post(`${base}/presentada`, { numeroDePlanillaIgss: 'PL-ALC-1', totalDeLaBoleta: '700.00' }),
    cliente.post(`${base}/pagar`, { cuentaBancariaId }),
    cliente.post(`${base}/anular`, motivo),
    cliente.post(RUTA_DEL_ISR, { mes: MES, cuentaBancariaId }),
    cliente.post(`${RUTA_DEL_ISR}/${pagoDeIsrId}/anular`, motivo),
  ]);
};

describe.each([
  ['localidad', () => porLocalidad],
  ['grupo de pago', () => porGrupo],
])('con alcance parcial por %s', (_, parcial) => {
  it('ve el estado sin dinero ni conteos, en la ficha, la lista y el ISR', async () => {
    const ficha = await parcial().get(`${RUTA_DE_DECLARACIONES}/${declaracionId}`);
    const lista = await parcial().get(RUTA_DE_DECLARACIONES);
    const isr = await parcial().get(`${RUTA_DEL_ISR}/del-mes?mes=${MES}`);
    const pagos = await parcial().get(RUTA_DEL_ISR);
    const avisos = await parcial().get(`${RUTA_DE_DECLARACIONES}/avisos`);

    const sinCifras = { estado: 'preparada', trabajadores: null, total: null, altas: null, cifrasOcultas: true };
    expect(ficha.cuerpo).toMatchObject(sinCifras);
    expect(ficha.cuerpo.avisos).toEqual([{ codigo: 'afiliacion_sin_numero', detalle: '' }, NOTA]);
    expect(lista.cuerpo[0]).toMatchObject(sinCifras);
    expect(isr.cuerpo).toMatchObject({ retenido: null, pago: { monto: null }, cifrasOcultas: true });
    expect(pagos.cuerpo[0]).toMatchObject({ monto: null });
    expect(avisos.cuerpo).toContainEqual(NOTA);
  });

  it('no puede preparar, presentar, pagar ni anular, y la respuesta no trae cifras', async () => {
    const respuestas = await acciones(parcial());

    for (const respuesta of respuestas) {
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
      expect(respuesta.cuerpo.error.codigo).toBe('declaracion_fuera_de_alcance');
      expect(JSON.stringify(respuesta.cuerpo)).not.toMatch(/\d\.\d{2}/);
    }
  });
});

describe('con alcance total y al perderlo', () => {
  it('ve las cifras completas', async () => {
    const ficha = await completo.get(`${RUTA_DE_DECLARACIONES}/${declaracionId}`);

    expect(ficha.cuerpo).toMatchObject({ cifrasOcultas: false, trabajadores: 1, total: '700.00' });
  });

  it('reintentar con la misma clave ya sin el alcance no devuelve lo guardado', async () => {
    const pagador = await usuario('Pasajero', [TODOS_LOS_GRUPOS, TODAS_LAS_LOCALIDADES]);
    await completo.post(`${RUTA_DE_DECLARACIONES}/${declaracionId}/presentada`, {
      numeroDePlanillaIgss: 'PL-ALC-2',
      totalDeLaBoleta: '700.00',
    });
    const cuerpo = { cuentaBancariaId, claveDeIdempotencia: 'b3f1c2a4-0d57-4a53-9a51-7f1f0b6c9d10' };
    const primera = await pagador.post(`${RUTA_DE_DECLARACIONES}/${declaracionId}/pagar`, cuerpo);
    await comoPropietario(
      `delete from core.rol_permisos where permiso = $1
         and rol_id in (select id from core.roles where nombre = 'Rol de Pasajero')`,
      [TODAS_LAS_LOCALIDADES],
    );
    const reintento = await pagador.post(`${RUTA_DE_DECLARACIONES}/${declaracionId}/pagar`, cuerpo);

    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(200);
    expect(reintento.cuerpo.error?.codigo).toBe('declaracion_fuera_de_alcance');
  });
});
