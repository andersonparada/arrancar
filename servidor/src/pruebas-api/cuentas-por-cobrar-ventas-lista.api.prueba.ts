/** La lista de ventas: encontrar una ya hecha para verla, reimprimirla o anularla. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import {
  autorizarVenta,
  CAJAS,
  P,
  VENTAS,
  ventaDe,
  prepararVentas,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioDeVentas;
let ventaId: string;

beforeAll(async () => {
  e = await prepararVentas(entorno, 'Lista');
  await e.vendedor.post(VENTAS, ventaDe(e));
  ventaId = (await e.vendedor.post(VENTAS, ventaDe(e))).cuerpo.id as string;
});

const lista = async (cliente = e.vendedor, consulta = '') => {
  const { estado, cuerpo } = await cliente.get(`${VENTAS}${consulta}`);
  expect(estado, JSON.stringify(cuerpo)).toBe(200);
  return cuerpo as { filas: Record<string, unknown>[]; total: number };
};

const numeros = async (consulta: string) => (await lista(e.vendedor, consulta)).filas.map((fila) => fila.numero);

describe('la lista de ventas', () => {
  it('trae las ventas, la más nueva primero, con lo justo para reconocerlas', async () => {
    const { filas, total } = await lista();

    expect(total).toBe(2);
    expect(filas[0]).toEqual({
      id: ventaId,
      fecha: expect.any(String),
      numero: 'CV-000002',
      conFactura: false,
      nombreDelCliente: 'Cliente de mostrador',
      total: expect.any(String),
      devuelto: '0.00',
      neto: expect.any(String),
      estado: 'vigente',
      entrega: 'entregada',
    });
  });

  it('se pagina', async () => {
    const segunda = await lista(e.vendedor, '?pagina=2&limite=1');

    expect(segunda.total).toBe(2);
    expect(segunda.filas.map((fila) => fila.numero)).toEqual(['CV-000001']);
  });

  it('filtra por número, cliente y fechas', async () => {
    expect(await numeros('?numero=000001')).toEqual(['CV-000001']);
    expect(await numeros('?cliente=MOSTRADÓR')).toHaveLength(2);
    expect(await numeros('?cliente=nadie')).toEqual([]);
    expect(await numeros('?cliente=%25')).toEqual([]);
    expect(await numeros('?hasta=2000-01-01')).toEqual([]);
    expect(await numeros('?desde=2000-01-01')).toHaveLength(2);
  });

  it('se anula desde lo encontrado y queda como anulada', async () => {
    const [encontrada] = (await lista(e.vendedor, '?numero=CV-000002')).filas;

    const referencia = encontrada!.id as string;
    const autorizacionId = await autorizarVenta(e, { accion: 'anular_venta', referencia, montoEnCentavos: 5000 });
    const anulada = await e.vendedor.post(`${VENTAS}/${referencia}/anular`, { motivo: 'Mal anotada', autorizacionId });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await numeros('?estado=anulada')).toEqual(['CV-000002']);
    expect(await numeros('?estado=vigente')).toEqual(['CV-000001']);
  });

  it('quien no tiene la caja no ve sus ventas', async () => {
    const ajeno = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Ajeno',
      apellidos: 'Ventas',
      permisos: [`${P}.ventas.ver`, `${P}.cajas.ver`],
    });
    const caja = { nombre: 'Caja dos', localidadId: null, bodegaId: null, activa: true };
    expect((await e.cuenta.propietario.post(CAJAS, caja)).estado).toBe(201);

    expect(await lista(ajeno)).toEqual({ filas: [], total: 0 });
  });

  it('sin el permiso de ver ventas responde 403', async () => {
    expect((await e.sinControl.get(VENTAS)).estado).toBe(403);
  });

  it('otra empresa no ve nada de esta', async () => {
    const otra = await darDeAltaCuenta(entorno, {
      nombre: 'Otra',
      usuario: 'propietariootralista',
      modulos: ['terceros', 'cuentas-por-cobrar'],
    });

    expect(await lista(otra.propietario)).toEqual({ filas: [], total: 0 });
  });
});
