import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { obtenerRegistroModulos } from '../modulos/core/modulos-sistema/registro-global.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { prepararRecepciones, type EscenarioDeRecepciones } from './soporte/escenario-de-recepciones.js';

const RUTA = '/api/compras/ordenes';
const MOTIVO = 'Prueba de órdenes de compra en dólares';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;

const cuerpo = (cambios: Record<string, unknown> = {}) => ({
  proveedorId: e.proveedorId,
  fecha: HOY,
  lineas: [
    {
      tipo: 'bien',
      destinoDelCosto: 'inventario',
      conceptoId: e.conceptoDeInventarioId,
      articuloId: e.articuloId,
      unidadId: e.referencias.unidadBaseId,
      descripcion: 'Concentrado',
      cantidad: '10',
      precioUnitario: '112',
    },
  ],
  ...cambios,
});

beforeAll(async () => {
  e = await prepararRecepciones(entorno, 'ordenesbodega', ['compras', 'multimoneda']);
  for (const permiso of obtenerRegistroModulos().obtener('compras')!.permisos) permiso.enPreparacion = false;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const tipo = await entorno.soporte.post('/api/tipos-de-cambio', {
    moneda: 'USD',
    fecha: HOY,
    referencia: '7.5',
    motivo: MOTIVO,
  });
  expect(tipo.estado, JSON.stringify(tipo.cuerpo)).toBe(201);
});

afterAll(async () => {
  await comoPropietario('delete from core.tipos_de_cambio where moneda = $1 and motivo = $2', ['USD', MOTIVO]);
});

describe('órdenes para bodega y en dólares', () => {
  it('cita el producto y su unidad, y el proveedor sin datos fiscales no resta IVA', async () => {
    const orden = await e.cuenta.propietario.post(RUTA, cuerpo());

    expect(orden.estado, JSON.stringify(orden.cuerpo)).toBe(201);
    expect(orden.cuerpo.lineas[0]).toMatchObject({
      articuloId: e.articuloId,
      unidadId: e.referencias.unidadBaseId,
      total: '1120.00',
      costo: '1120.00',
      tratamientoDeIva: 'regimen_desconocido',
    });
  });

  it('el equivalente en quetzales sale del tipo oficial, no del pactado', async () => {
    const orden = await e.cuenta.propietario.post(RUTA, cuerpo({ moneda: 'USD', tipoDeCambioPactado: '1' }));

    expect(orden.estado, JSON.stringify(orden.cuerpo)).toBe(201);
    expect(orden.cuerpo).toMatchObject({ totalConIva: '1120.00', totalEnQuetzales: '8400.00' });
    expect(orden.cuerpo.tipoDeCambioPactado).toBe('1.000000');
  });

  it('lo que la orden cita no se elimina', async () => {
    const { proveedorId } = e;
    const respuesta = await e.cuenta.propietario.delete(`/api/terceros/${e.terceroId}`);
    const orden = await e.cuenta.propietario.post(RUTA, cuerpo());

    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
    expect(orden.cuerpo.proveedorId).toBe(proveedorId);
  });
});
