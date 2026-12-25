/**
 * «En bodega o sin asignar»: los meses se cuentan desde que el bien quedó disponible en la bodega, no desde su
 * adquisición (AFI §3.9, §13), aunque la fila de alta lleve la fecha de adquisición.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, crearUbicaciones, datosDeActivo } from './soporte/escenario-de-activos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { haceDias } from './soporte/escenario-de-documentos.js';

const RUTA = '/api/activos-fijos/activos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

describe('en bodega desde que quedó disponible', () => {
  beforeAll(async () => {
    const modulos = ['terceros', 'libro-de-compras', 'activos-fijos'];
    cuenta = await darDeAltaCuenta(entorno, { nombre: 'Bodega desde', usuario: 'propietariobodega', modulos });
  });

  it('una obra adquirida meses antes cuenta desde su fecha de disponibilidad', async () => {
    const vehiculosId = await claseDe(cuenta, 'Vehículos');
    const { localidadId } = await crearUbicaciones(cuenta);
    const datos = datosDeActivo(vehiculosId, { descripcion: 'Obra antigua', fechaDeAdquisicion: '2025-01-10' });
    const creado = await cuenta.propietario.post(RUTA, datos);
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    const id = creado.cuerpo.id as string;
    const costo = {
      contrapartida: 'compra_sin_factura',
      claseDeCosto: 'adquisicion',
      fecha: '2025-01-12',
      monto: '1000.00',
      documentoDeSoporte: 'F-1',
    };
    expect((await cuenta.propietario.post(`${RUTA}/${id}/costos`, costo)).estado).toBe(201);
    // Disponible hace menos de dos meses.
    const disponible = haceDias(28);
    const uso = { activoIds: [id], fechaDeInicioDeUso: disponible };
    const ubicacion = { localidadId, departamentoId: null, responsable: null };
    const puesto = await cuenta.propietario.post(`${RUTA}/poner-en-uso`, { ...uso, ubicacion });
    expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(200);

    const fila = (await cuenta.propietario.get('/api/activos-fijos/reportes/en-bodega')).cuerpo.filas.find(
      (f: { descripcion: string }) => f.descripcion === 'Obra antigua',
    );

    expect(fila).toMatchObject({ desde: disponible, pasaDelAviso: false });
    expect(fila.mesesEnBodega).toBeLessThan(2);
  });
});
