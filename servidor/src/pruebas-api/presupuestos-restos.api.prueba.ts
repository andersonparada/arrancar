import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/presupuestos/presupuestos';
const RUBROS = '/api/presupuestos/rubros';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let rubroId = '';
let anio = 2040;
const rubro = { nombre: 'Jornales', orden: 1, mide: 'gasto' };

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Restos', usuario: 'duenorestos', modulos: ['presupuestos'] });
  rubroId = (await cuenta.propietario.post(RUBROS, rubro)).cuerpo.id;
});

async function aprobado() {
  const mesInicial = `${++anio}-01-01`;
  const id = (await cuenta.propietario.post(RUTA, { nombre: `Plan ${anio}`, mesInicial, meses: 12 })).cuerpo.id;
  const renglon = { rubroId, mes: mesInicial, monto: '1000' };
  const renglonId = (await cuenta.propietario.post(`${RUTA}/${id}/renglones`, renglon)).cuerpo.id;
  await cuenta.propietario.post(`${RUTA}/${id}/aprobar`, {});
  return { id, renglonId, mesInicial };
}

describe('restos de Presupuestos', () => {
  it('lo que devuelve el presupuesto exige además «ver»', async () => {
    const { id, renglonId } = await aprobado();
    const sinVer = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Montos',
      permisos: ['crear', 'editar', 'aprobar'].map((accion) => `presupuestos.presupuestos.${accion}`),
    });
    const copia = { nombre: 'Atajo', mesInicial: '2060-01-01' };

    const copiar = await sinVer.post(`${RUTA}/${id}/copiar`, copia);
    const ampliar = await sinVer.post(`${RUTA}/${id}/cambios`, { clase: 'ampliacion', renglonId, monto: '1' });
    const crear = await sinVer.post(RUTA, { ...copia, meses: 1 });

    expect([copiar.estado, ampliar.estado, crear.estado]).toEqual([403, 403, 403]);
    expect(copiar.cuerpo.error.mensaje).toBe('Para copiar también necesita «Ver presupuestos».');
  });

  it('el reintento de un cambio no lo repite', async () => {
    const { id, renglonId } = await aprobado();
    const cambio = { clase: 'ampliacion', renglonId, monto: '3500', claveDeIdempotencia: randomUUID() };

    await cuenta.propietario.post(`${RUTA}/${id}/cambios`, cambio);
    const reintento = await cuenta.propietario.post(`${RUTA}/${id}/cambios`, cambio);
    const otro = await cuenta.propietario.post(`${RUTA}/${id}/cambios`, { ...cambio, monto: '1' });

    expect(reintento.cuerpo.renglones[0].montoVigente).toBe('4500.00');
    expect([reintento.estado, otro.estado]).toEqual([200, 409]);
    const historial = (await cuenta.propietario.get(`${RUTA}/${id}/cambios`)).cuerpo;
    expect(historial).toHaveLength(1);
    expect(historial[0]).not.toHaveProperty('hashDelContenido');
  });

  it('las autorizaciones y los rubros no se depuran', async () => {
    const filas = await comoPropietario<{ recurso: string }>(
      `select recurso from core.recursos_de_auditoria_permanente where recurso like 'presupuestos.%' order by 1`,
      [],
    );

    expect(filas.map((fila) => fila.recurso)).toEqual([
      'presupuestos.configuracion',
      'presupuestos.presupuestos',
      'presupuestos.rubros',
    ]);
  });

  it('cambiar lo que mueve un rubro aprobado pide motivo y deja rastro', async () => {
    await aprobado();
    const sinDinero = { ...rubro, mueveDinero: false };

    const sinMotivo = await cuenta.propietario.put(`${RUBROS}/${rubroId}`, sinDinero);
    const conMotivo = await cuenta.propietario.put(`${RUBROS}/${rubroId}`, { ...sinDinero, motivo: 'De bodega' });

    expect([sinMotivo.estado, conMotivo.estado]).toEqual([400, 200]);
    const [entrada] = await comoPropietario<{ motivo: string }>(
      `select motivo from core.auditoria where recurso = 'presupuestos.rubros' and registro_id = $1`,
      [rubroId],
    );
    expect(entrada?.motivo).toBe('De bodega');
  });
});
