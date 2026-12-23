/**
 * CXC-1s, desde cuándo cuenta lo ingresado: el documento existe en la cartera desde el día del ingreso, así que en un
 * corte anterior sigue en «Clientes sin auxiliar» y lo cobrado entonces es saldo a favor.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { porCobrar, RUTA, usarEscenarioSinAuxiliar } from './soporte/escenario-sin-auxiliar.js';

const EMISION = haceDias(20);
const PAGO = haceDias(10);
const AYER = haceDias(1);
const s = usarEscenarioSinAuxiliar('sinauxfechas');
const { facturar, ingresar, enCartera, propietario } = s;

beforeAll(s.preparar);

const emitida = (numero: string) => facturar(numero, [porCobrar('1120.00')], { fechaEmision: EMISION });
/** Los saldos de cargos y abonos de un documento del libro en el corte. */
const alCorte = async (corte: string, documentoId: string) => {
  const propios = (await enCartera(documentoId)).map((d: { id: string }) => d.id);
  const { cuerpo } = await propietario().get(`${RUTA}/clientes/${s.escenario().clienteId}/saldos?corte=${corte}`);
  return [...cuerpo.cargos, ...cuerpo.abonos]
    .filter((saldo: { id: string }) => propios.includes(saldo.id))
    .map((saldo: { saldo: string }) => saldo.saldo);
};

describe('cortes de lo ingresado', () => {
  it('antes del día del ingreso no está en la cartera; desde ese día sí', async () => {
    const id = await emitida('F1');
    await ingresar(id);

    expect(await alCorte(AYER, id)).toEqual([]);
    expect(await alCorte(HOY, id)).toEqual(['1120.00']);
    const [cargo] = await enCartera(id);
    expect(cargo).toMatchObject({ fechaEmision: EMISION, ingresadoEl: HOY });
  });

  it('lo cobrado antes del ingreso conserva su fecha y la aplicación cuenta desde el ingreso', async () => {
    const id = await emitida('F2');
    await ingresar(id);
    const [cargo] = await enCartera(id);

    const cobro = await s.cobrar(cargo.id, '1120.00', { fecha: PAGO });

    const [aplicacion] = await comoPropietario(
      `select a.fecha::text, c.fecha::text as cobrado from cuentas_por_cobrar.aplicaciones_de_cobros a
       join cuentas_por_cobrar.cobros c on c.id = a.cobro_id where c.id = $1`,
      [cobro.id],
    );
    expect(aplicacion).toEqual({ fecha: HOY, cobrado: PAGO });
    expect(await alCorte(AYER, id)).toEqual([]);
  });

  it('lo que el usuario fecha aparte no puede ser antes del ingreso y el mensaje dice por qué', async () => {
    const id = await emitida('F3');
    await ingresar(id);
    const [cargo] = await enCartera(id);
    const cobro = await propietario().post(`${RUTA}/cobros`, {
      clienteId: s.escenario().clienteId,
      forma: 'directo',
      medio: 'transferencia',
      referencia: 'T-F3',
      monto: '300.00',
      fecha: PAGO,
      aplicaciones: [],
      anticipo: { naturaleza: 'bien' },
      claseDelSaldoAFavor: 'cobro',
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);

    const antes = await propietario().post(`${RUTA}/cobros/${cobro.cuerpo.id}/aplicar`, {
      fecha: AYER,
      aplicaciones: [{ cargoId: cargo.id, monto: '300.00' }],
    });

    expect(antes.cuerpo.error.codigo).toBe('fecha_de_aplicacion_invalida');
    expect(antes.cuerpo.error.mensaje).toContain('la factura entró a la cartera el');
  });
});
