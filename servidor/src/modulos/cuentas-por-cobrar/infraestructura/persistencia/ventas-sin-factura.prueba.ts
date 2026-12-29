/** Prueba de integración contra PostgreSQL: lo que queda por facturar a cada cliente a una fecha. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bd, grupoConexiones } from '../../../core/base-datos/conexion.js';
import { UnidadDeTrabajoPostgres } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { armarEscenario, contextoDe, HOY, limpiarEscenario, type Escenario } from './escenario.soporte.js';
import {
  sembrarFormaConCertificador,
  sembrarPedidoEntregado,
  sembrarVentaPendiente,
} from './ventas-sin-factura.soporte.js';
import { VentasSinFacturaDrizzle } from './ventas-sin-factura.drizzle.js';

let e: Escenario;
let formaId: string;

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
    formaId = await sembrarFormaConCertificador(e);
    await sembrarVentaPendiente(e, { formaId, pagado: '40.00', cambios: { condicion: 'mixto' } });
    await sembrarVentaPendiente(e, { formaId, pagado: '100.00' });

    expect(await porFacturar(HOY)).toEqual([
      { clienteId: e.clienteId, nombreDelCliente: 'La finca vecina', montoCentavos: 6_000 },
    ]);
    expect(await porFacturar('2020-01-01')).toEqual([]);
  });

  it('el anticipo de un pedido no se resta: sigue en Anticipos de clientes hasta certificar', async () => {
    await sembrarPedidoEntregado(e, { formaId, total: '1120.00', anticipo: '400.00', alEntregar: '300.00' });

    // Los Q60.00 de antes y los Q820.00 del pedido (Q1,120.00 menos lo cobrado al entregar).
    expect(await porFacturar(HOY)).toMatchObject([{ montoCentavos: 6_000 + 82_000 }]);
  });

  it('es de toda la empresa: quien no ve todas las cajas recibe el mismo saldo', async () => {
    const sinCajas = () =>
      new UnidadDeTrabajoPostgres(bd).ejecutar(contextoDe(e, e.usuarioB), () =>
        new VentasSinFacturaDrizzle().porFacturarAl(HOY),
      );

    expect(await sinCajas()).toMatchObject([{ montoCentavos: 88_000 }]);
  });
});
