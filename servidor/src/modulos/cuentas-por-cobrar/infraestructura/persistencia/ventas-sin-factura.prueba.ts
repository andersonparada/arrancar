/** Prueba de integración contra PostgreSQL: lo que queda por facturar a cada cliente a una fecha. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bd, grupoConexiones } from '../../../core/base-datos/conexion.js';
import { UnidadDeTrabajoPostgres } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { armarEscenario, contextoDe, HOY, limpiarEscenario, type Escenario } from './escenario.soporte.js';
import { sembrarFormaConCertificador, sembrarVentaPendiente } from './ventas-sin-factura.soporte.js';
import { VentasSinFacturaDrizzle } from './ventas-sin-factura.drizzle.js';

let e: Escenario;

const enLaEmpresa = <T>(trabajo: () => Promise<T>) =>
  new UnidadDeTrabajoPostgres(bd).ejecutar(contextoDe(e, e.usuarioA, ['cuentas-por-cobrar.cajas']), trabajo);
const porFacturar = (fecha: string) => enLaEmpresa(() => new VentasSinFacturaDrizzle().porFacturarAl(fecha));

beforeAll(async () => {
  e = await armarEscenario('ventassinfacturaprueba');
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

describe('lo que queda por facturar', () => {
  it('sin formas con certificador no hay nada que informar', async () => {
    expect(await porFacturar(HOY)).toBeNull();
  });

  it('es lo que no se pagó en cada venta entregada y sin factura, por cliente', async () => {
    const formaId = await sembrarFormaConCertificador(e);
    await sembrarVentaPendiente(e, { formaId, pagado: '40.00', cambios: { condicion: 'mixto' } });
    await sembrarVentaPendiente(e, { formaId, pagado: '100.00' });

    expect(await porFacturar(HOY)).toEqual([
      { clienteId: e.clienteId, nombreDelCliente: 'La finca vecina', montoCentavos: 6_000 },
    ]);
    expect(await porFacturar('2020-01-01')).toEqual([]);
  });
});
