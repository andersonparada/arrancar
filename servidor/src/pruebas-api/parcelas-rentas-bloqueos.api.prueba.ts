import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import {
  RUTA_DE_CONTRATOS as RUTA,
  crearParcelaDePrueba,
  crearTerceroDePrueba,
  cuerpoDeContrato,
} from './soporte/escenario-de-contratos.js';

const RENTAS = '/api/parcelas/rentas';
const ESPERA_MS = 800;

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let base: { localidadId: string; contraparteId: string; parcelaIds: string[] };
let tipoId: string;
let propietario: pg.Client;
let contador = 0;

const registrar = async () => {
  contador += 1;
  const parcelaId = await crearParcelaDePrueba(
    cuenta.propietario,
    { localidadId: base.localidadId, tipoId },
    `RB-${contador}`,
  );
  const cuerpo = cuerpoDeContrato(
    { ...base, parcelaIds: [parcelaId] },
    { fechaDeInicio: '2090-01-01', fechaDeFin: '2090-12-31' },
  );
  const creado = await cuenta.propietario.post(RUTA, cuerpo);
  expect(creado.estado).toBe(201);
  return creado.cuerpo as { id: string; cuotas: { id: string }[] };
};

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Rentas y bloqueos',
    usuario: 'propietarioparcelasbloqueos',
    modulos: ['terceros', 'parcelas'],
  });
  tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  base = {
    localidadId: await crearLocalidadDePrueba(cuenta.propietario, 'RB-1'),
    contraparteId: await crearTerceroDePrueba(cuenta.propietario, 'Arrendador de Bloqueos'),
    parcelaIds: [],
  };
  propietario = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await propietario.connect();
});

afterAll(async () => {
  await propietario.end();
});

describe('bloqueo del contrato al tocar sus cuotas', () => {
  /** Lanza la operación mientras otra transacción tiene la fila del contrato bloqueada: debe esperar. */
  async function esperaElContrato(contratoId: string, operacion: () => Promise<{ estado: number }>) {
    await propietario.query('begin');
    await propietario.query('select 1 from parcelas.contratos where id = $1 for update', [contratoId]);
    const pendiente = operacion();
    const primero = await Promise.race([
      pendiente.then(() => 'terminó'),
      new Promise((resolver) => setTimeout(() => resolver('esperó'), ESPERA_MS)),
    ]);
    await propietario.query('commit');
    return { primero, estado: (await pendiente).estado };
  }

  it.each([
    ['marcar', (id: string) => cuenta.propietario.post(`${RENTAS}/${id}/marcar`, {})],
    ['omitir', (id: string) => cuenta.propietario.post(`${RENTAS}/${id}/omitir`, { motivo: 'Condonada' })],
  ])('al %s una cuota espera a que suelten el contrato', async (_accion, operacion) => {
    const contrato = await registrar();

    const { primero, estado } = await esperaElContrato(contrato.id, () => operacion(contrato.cuotas[0]!.id));

    expect(primero).toBe('esperó');
    expect(estado).toBe(200);
  });

  it('al desmarcar una cuota espera a que suelten el contrato', async () => {
    const contrato = await registrar();
    const cuotaId = contrato.cuotas[0]!.id;
    await cuenta.propietario.post(`${RENTAS}/${cuotaId}/marcar`, {});

    const { primero, estado } = await esperaElContrato(contrato.id, () =>
      cuenta.propietario.post(`${RENTAS}/${cuotaId}/desmarcar`, {}),
    );

    expect(primero).toBe('esperó');
    expect(estado).toBe(200);
  });
});
