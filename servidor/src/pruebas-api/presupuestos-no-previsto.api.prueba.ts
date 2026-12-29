/** «Agregar algo no previsto» en un presupuesto aprobado: por la API y en la base. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { rechazoDe } from './soporte/como-aplicacion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/presupuestos/presupuestos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let rubroId = '';
let id = '';

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Previsto', usuario: 'duenoprevisto', modulos: ['presupuestos'] });
  const rubro = { nombre: 'Jornales', orden: 1, mide: 'gasto' };
  rubroId = (await cuenta.propietario.post('/api/presupuestos/rubros', rubro)).cuerpo.id;
  const datos = { nombre: 'Plan', mesInicial: '2040-01-01', meses: 12 };
  id = (await cuenta.propietario.post(RUTA, datos)).cuerpo.id;
  await cuenta.propietario.post(`${RUTA}/${id}/renglones`, { rubroId, mes: '2040-01-01', monto: '1000' });
  await cuenta.propietario.post(`${RUTA}/${id}/aprobar`, {});
});

const pedido = () => ({ rubroId, mes: '2040-03-01', monto: '250', claveDeIdempotencia: randomUUID() });
const ruta = () => `${RUTA}/${id}/renglones/no-previsto`;

describe('agregar algo no previsto', () => {
  it('entra con original en cero y su monto como ampliación; el reintento no lo repite', async () => {
    const cuerpo = pedido();

    const primero = await cuenta.propietario.post(ruta(), cuerpo);
    const reintento = await cuenta.propietario.post(ruta(), cuerpo);

    expect([primero.estado, reintento.estado], JSON.stringify(primero.cuerpo)).toEqual([200, 200]);
    expect(reintento.cuerpo.renglones).toHaveLength(2);
    expect(reintento.cuerpo.renglones[1]).toMatchObject({ monto: '0.00', montoVigente: '250.00' });
    expect((await cuenta.propietario.get(`${RUTA}/${id}/cambios`)).cuerpo).toHaveLength(1);
  });

  it('exige «aprobar»: quien solo edita no puede', async () => {
    const editor = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Edita',
      permisos: ['ver', 'editar'].map((accion) => `presupuestos.presupuestos.${accion}`),
    });

    expect((await editor.post(ruta(), pedido())).estado).toBe(403);
  });

  it('en la base solo entra en cero: con monto, lo aprobado sigue cerrado', async () => {
    const insertar = (monto: number) =>
      rechazoDe(
        {},
        `insert into presupuestos.renglones (empresa_id, presupuesto_id, rubro_id, mes, monto_original)
         select empresa_id, presupuesto_id, rubro_id, mes, ${monto} from presupuestos.renglones
          where presupuesto_id = $1 limit 1`,
        { parametros: [id], comoDueno: true },
      );

    expect(await insertar(5)).toMatchObject({ codigo: 'AR010' });
    expect(await insertar(0)).toBeNull();
  });
});
