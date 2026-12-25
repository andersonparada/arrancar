/** El tipo de factura según el régimen de la empresa en la fecha de emisión, con las cifras de una factura de Q700.00. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa, HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import {
  conFactura,
  estadoDe,
  prepararConFactura,
  REGISTRAR_CON_FACTURA,
  type EscenarioConFactura,
} from './ventas-con-factura.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConFactura;

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'tipodefactura');
  await configurarEmpresa(e.cuenta, { regimenIva: 'pequeno_contribuyente' });
});

const de700 = (cambios: Record<string, unknown>) =>
  conFactura(e, {
    total: '700.00',
    lineas: [{ productoId: e.productoId, cantidad: '1', precioUnitario: '700.00' }],
    ...cambios,
  });

const vender = async (cambios: Record<string, unknown>) =>
  e.dueno.post(REGISTRAR_CON_FACTURA, de700(cambios) as Record<string, unknown>);

const tipos = async (fecha = HOY) => (await e.dueno.get(`/api/${P}/ventas/tipos-de-factura?fecha=${fecha}`)).cuerpo;

/** El ingreso sin IVA que dan los reportes de ventas por la venta con esa factura. */
async function ingresoDe(ventaId: string): Promise<string> {
  const { cuerpo } = await e.dueno.get(`/api/${P}/reportes/ventas-por-producto?desde=${HOY}&hasta=${HOY}`);
  const [venta] = await comoPropietario<{ regimen: string }>(
    'select regimen_iva as regimen from cuentas_por_cobrar.ventas where id = $1',
    [ventaId],
  );
  expect(venta!.regimen).toBe('pequeno_contribuyente');
  return cuerpo.totales.find((total: { clave: string }) => total.clave === 'ingresoSinIva').valor;
}

describe('la venta con factura de un pequeño contribuyente', () => {
  it('la pantalla recibe FPEQ como propuesto y solo FPEQ y FCAP', async () => {
    expect(await tipos()).toMatchObject({ propuesto: 'FPEQ', ofrecidos: ['FPEQ', 'FCAP'], motivoSinTipos: null });
  });

  it('una FACT sin confirmar se rechaza en el campo del tipo y no queda nada', async () => {
    const solicitud = de700({ serie: 'SINCONF' }) as Record<string, unknown>;

    const respuesta = await e.dueno.post(REGISTRAR_CON_FACTURA, solicitud);

    expect(respuesta.cuerpo.error).toMatchObject({
      codigo: 'tipo_de_factura_fuera_del_regimen',
      detalles: [{ campo: 'tipoDte' }],
    });
    expect((await estadoDe(solicitud.autorizacion as string)).documentos).toEqual([]);
  });

  it('con FPEQ no hay IVA y el ingreso son los Q700.00', async () => {
    const respuesta = await vender({ serie: 'PEQ', tipoDte: 'FPEQ' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect((await estadoDe(respuesta.cuerpo.factura.autorizacion)).documentos).toMatchObject([
      { total: '700.00', iva: '0.00' },
    ]);
    expect(await ingresoDe(respuesta.cuerpo.id)).toBe('700.00');
  });

  it('una FACT confirmada lleva Q75.00 de IVA, Q625.00 de ingreso y su rastro', async () => {
    const respuesta = await vender({ serie: 'CONF', tipoConfirmado: true });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const [documento] = (await estadoDe(respuesta.cuerpo.factura.autorizacion)).documentos;
    expect(documento).toMatchObject({ total: '700.00', iva: '75.00' });
    // La FPEQ de la prueba anterior suma 700.00.
    expect(await ingresoDe(respuesta.cuerpo.id)).toBe('1325.00');
    const rastro = await comoPropietario<{ motivo: string }>(
      `select motivo from core.auditoria where registro_id = $1 and accion = 'confirmar'`,
      [documento!.id],
    );
    expect(rastro).toEqual([{ motivo: expect.stringContaining('tipo_de_factura_fuera_del_regimen: FACT') }]);
  });

  it('las cambiarias de pequeño contribuyente tampoco van de contado', async () => {
    const respuesta = await vender({
      tipoDte: 'FCAP',
      condicion: 'contado',
      pagos: [{ medioId: e.medios.efectivo, monto: '700.00' }],
    });

    expect(respuesta.cuerpo.error?.codigo).toBe('factura_cambiaria_de_contado');
  });

  it('rige el mes de emisión: al pasar a general, el mes anterior sigue siendo de pequeño', async () => {
    const delMes = primerDiaDelMes(0);
    const mesAnterior = new Date(Date.parse(`${delMes}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

    await configurarEmpresa(e.cuenta, { regimenIva: 'general', vigenteDesde: delMes });

    expect(await tipos(mesAnterior)).toMatchObject({ propuesto: 'FPEQ' });
    expect(await tipos(delMes)).toMatchObject({ propuesto: 'FACT', ofrecidos: ['FACT', 'FCAM'] });
  });

  it('el formulario del Libro de ventas usa la misma regla', async () => {
    const { cuerpo } = await e.dueno.get(`/api/libro-de-ventas/documentos/tipos-de-factura?fecha=${HOY}`);

    expect(cuerpo).toMatchObject({ propuesto: 'FACT' });
  });
});
