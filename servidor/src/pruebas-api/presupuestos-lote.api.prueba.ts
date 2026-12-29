import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/presupuestos/presupuestos';
const RUBROS = '/api/presupuestos/rubros';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let rubroId = '';

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Lotes', usuario: 'duenolotes', modulos: ['presupuestos'] });
  rubroId = (await cuenta.propietario.post(RUBROS, { nombre: 'Luz', orden: 1, mide: 'gasto' })).cuerpo.id;
});

async function borrador(anio: number) {
  const datos = { nombre: `Plan ${anio}`, mesInicial: `${anio}-01-01`, meses: 12 };
  return (await cuenta.propietario.post(RUTA, datos)).cuerpo.id as string;
}

const renglon = (mes: string) => ({ rubroId, mes, monto: '500.00' });

describe('renglones en lote por API', () => {
  it('«cada mes» entra entero y se quita entero', async () => {
    const ruta = `${RUTA}/${await borrador(2031)}/renglones/lote`;

    const puestos = await cuenta.propietario.post(ruta, { agregar: [renglon('2031-01-01'), renglon('2031-02-01')] });
    const quitar = puestos.cuerpo.renglones.map((r: { id: string }) => r.id);
    const quitados = await cuenta.propietario.post(ruta, { quitar });

    expect(puestos.estado, JSON.stringify(puestos.cuerpo)).toBe(200);
    expect(puestos.cuerpo.renglones).toHaveLength(2);
    expect(quitados.cuerpo.renglones).toEqual([]);
  });

  it('si un renglón no sirve, no queda ninguno', async () => {
    const id = await borrador(2032);

    const fuera = await cuenta.propietario.post(`${RUTA}/${id}/renglones/lote`, {
      agregar: [renglon('2032-01-01'), renglon('2040-01-01')],
    });

    expect(fuera.estado).toBe(400);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo.renglones).toEqual([]);
  });

  it('sin los módulos de las cuentas y los conceptos, el rubro no admite ninguno', async () => {
    const origenes = await cuenta.propietario.get(`${RUBROS}/${rubroId}/origenes`);

    expect(origenes.cuerpo).toMatchObject({ admite: { cuentas: false, conceptos: false } });
  });
});
