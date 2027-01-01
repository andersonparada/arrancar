/**
 * D1-i: la factura del día del pequeño contribuyente contra PostgreSQL real: qué ventas entran, la diferencia, la
 * devolución de una venta incluida, la anulación y quien no ve la caja.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { RUTA_DOCUMENTOS_DE_VENTA as LIBRO } from './soporte/escenario-de-ventas.js';
import { devolver, pedidoDeDevolucion } from './ventas-con-devolucion.soporte.js';
import { crearProducto, type EscenarioConDescarga } from './ventas-con-descarga.soporte.js';
import { conFactura, REGISTRAR_CON_FACTURA } from './ventas-con-factura.soporte.js';
import { anularFactura, conceptoDelMaiz, sofiaEnOtraCaja } from './ventas-ligadas.soporte.js';
import {
  copiarVenta,
  enElLibro,
  prepararFacturaDelDia,
  regularizacionDe,
  renglonesDeLaFacturaDe,
  type EscenarioDelDia,
} from './ventas-del-dia.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioDelDia;

beforeAll(async () => {
  e = await prepararFacturaDelDia(entorno, 'facturadeldia');
  await comoPropietario(
    `insert into core.usuario_permisos (cuenta_id, usuario_id, permiso)
     select $1, id, 'cuentas-por-cobrar.ventas.devolver' from core.usuarios where usuario = $2`,
    [e.cuenta.cuentaId, e.usuarioDelEncargado],
  );
});

/** Las de pruebas anteriores dejan de contar: la factura del día solo junta las de pequeño contribuyente. */
const apartar = () =>
  comoPropietario(`update cuentas_por_cobrar.ventas set regimen_iva = 'general' where empresa_id = $1`, [
    e.cuenta.empresaId,
  ]);

describe('qué ventas entran', () => {
  it('Q49.99 entra y Q50.00 no; la suma exacta pregunta, liga sin cartera y anularla las suelta', async () => {
    await apartar();
    const ventas = [await e.venta('10.00'), await e.venta('49.99')];
    const grande = await e.venta('50.00');

    const pregunta = await e.factura('59.99');
    expect(pregunta.cuerpo.error.codigo, JSON.stringify(pregunta.cuerpo)).toBe('factura_de_venta_anotada');
    expect(pregunta.cuerpo.error.detalles.delDia).toMatchObject({ cuantas: 2, totalCentavos: 5999, noEntran: 1 });

    const conLaGrande = await e.factura('109.99', { ventas: [...ventas, grande] });
    expect(conLaGrande.cuerpo.error.message ?? conLaGrande.cuerpo.error.mensaje).toContain('lleva su propia factura');

    const ligada = await e.factura('59.99', { ventas });
    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);
    expect(ligada.cuerpo.documento.destino).toBeNull();
    expect(await regularizacionDe(ventas[0]!.id)).toMatchObject({ dia: HOY, diferencia: '0.00', vigente: true });

    const repetida = await e.factura('59.99', { ventas });
    expect(repetida.estado).toBeGreaterThanOrEqual(400);

    expect((await anularFactura(e, ligada.cuerpo.documento.id)).estado).toBe(200);
    expect(await regularizacionDe(ventas[1]!.id)).toMatchObject({ vigente: false });
    expect((await e.factura('59.99', { ventas })).estado).toBe(201);
  });

  it('las fiadas entran con su deuda viva y la del cliente con NIT viene sin marcar', async () => {
    await apartar();
    const fiada = await e.venta('10.00', { clienteId: e.sinNit, condicion: 'credito', pagos: [] });
    await e.venta('10.00', { clienteId: e.clienteId });

    const lista = await e.dueno.get(`${LIBRO}/ventas-por-ligar?fecha=${HOY}&dia=${HOY}`);
    expect(lista.cuerpo.delDia).toMatchObject({ cuantas: 1, sinMarcar: 1, totalCentavos: 1000 });
    expect(lista.cuerpo.delDia.ventas.map(({ marcada }: { marcada: boolean }) => marcada).sort()).toEqual([
      false,
      true,
    ]);

    const ligada = await e.factura('10.00', { ventas: [fiada] });
    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);
    const cargos = await comoPropietario(
      `select estado from cuentas_por_cobrar.documentos where venta_id = $1 and origen = 'venta_de_control'`,
      [fiada.id],
    );
    expect(cargos).toEqual([{ estado: 'vigente' }]);
  });
});

describe('cuando no cuadra', () => {
  it('por un centavo pide el motivo y con él queda la diferencia, sin ingreso nuevo', async () => {
    await apartar();
    const ventas = [await e.venta('10.00')];

    const sinMotivo = await e.factura('10.01', { ventas });
    expect(sinMotivo.cuerpo.error.codigo, JSON.stringify(sinMotivo.cuerpo)).toBe('liga_no_valida');

    const conMotivo = await e.factura('10.01', { ventas, motivoDeLaFacturaDelDia: 'Se emitió mal el total' });
    expect(conMotivo.estado, JSON.stringify(conMotivo.cuerpo)).toBe(201);
    expect(conMotivo.cuerpo.avisos.join(' ')).toContain('Faltan Q0.01');
    expect(await regularizacionDe(ventas[0]!.id)).toMatchObject({ diferencia: '0.01' });
  });
});

/** La venta se anotó y entregó hace tantos días. */
const haceDias = (ventaId: string, dias: number) =>
  comoPropietario(
    `update cuentas_por_cobrar.ventas set fecha = fecha - $2::int, fecha_de_entrega = fecha_de_entrega - $2::int
     where id = $1`,
    [ventaId, dias],
  );

describe('la factura hecha otro día', () => {
  it('sin ventas ese día pregunta por el último anterior, y no más allá del plazo', async () => {
    await apartar();
    const vieja = await e.venta('10.00');
    await haceDias(vieja.id, 40);
    const conConsumidorFinal = () =>
      conFactura(e, {
        ...{ tipoDte: 'FPEQ', clienteId: e.sinNit, total: '12.00', condicion: 'contado' },
        lineas: [{ productoId: e.productoId, cantidad: '1', precioUnitario: '12.00' }],
      });
    const fueraDePlazo = await e.factura('12.00');
    expect(fueraDePlazo.estado, JSON.stringify(fueraDePlazo.cuerpo)).toBe(201);

    await haceDias((await e.venta('10.00')).id, 2);
    await haceDias((await e.venta('12.00')).id, 1);

    const enElLibro = await e.factura('12.00');
    const alVender = await e.dueno.post(REGISTRAR_CON_FACTURA, conConsumidorFinal());

    for (const { cuerpo } of [enElLibro, alVender]) {
      expect(cuerpo.error?.codigo, JSON.stringify(cuerpo)).toBe('factura_de_venta_anotada');
      expect(cuerpo.error.detalles.delDia).toMatchObject({ cuantas: 1, totalCentavos: 1200 });
      expect(cuerpo.error.detalles.delDia.dia < HOY).toBe(true);
    }
  });
});

describe('devolver una venta incluida', () => {
  it('se permite, no cambia el Libro y al volver a ligar entra por su neto', async () => {
    await apartar();
    const venta = await e.venta('20.00', {}, '2');
    const ligada = await e.factura('40.00', { ventas: [venta] });
    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);

    const lineas = [{ lineaId: venta.lineas[0]!.id, cantidad: '1' }];
    const devolucion = await devolver(
      e,
      venta.id,
      pedidoDeDevolucion(lineas, { medioId: e.medios.efectivo, recibidoPor: 'Juan Pérez', quien: e.dueno }),
    );
    expect(devolucion.estado, JSON.stringify(devolucion.cuerpo)).toBe(201);

    expect((await anularFactura(e, ligada.cuerpo.documento.id)).estado).toBe(200);
    const otraVez = await e.factura('20.00', { ventas: [venta] });
    expect(otraVez.estado, JSON.stringify(otraVez.cuerpo)).toBe(201);
    expect(await regularizacionDe(venta.id)).toMatchObject({ monto: '20.00', vigente: true });
  });
});

describe('quien no ve la caja y dos a la vez', () => {
  it('sabe cuántas son, sin montos ni cajas, y no las puede ligar; y de dos registros solo uno liga', async () => {
    await apartar();
    const venta = await e.venta('10.00');
    const { cliente } = await sofiaEnOtraCaja(e, ['libro-de-ventas.documentos.crear']);

    const lista = await cliente.get(`${LIBRO}/ventas-por-ligar?fecha=${HOY}&dia=${HOY}`);
    expect(lista.cuerpo.delDia, JSON.stringify(lista.cuerpo)).toMatchObject({
      ...{ cuantas: 1, totalCentavos: null, deOtraCaja: 1, cajas: [], ventas: [] },
    });
    const suya = await e.factura('10.00', { ventas: [venta], quien: cliente });
    expect(suya.estado).toBeGreaterThanOrEqual(400);

    const juntas = await Promise.all([
      e.factura('10.00', { ventas: [venta] }),
      e.factura('10.00', { ventas: [venta] }),
    ]);
    expect(juntas.map(({ estado }) => estado).filter((estado) => estado === 201)).toHaveLength(1);
  });
});

describe('desde «Venta con factura»', () => {
  it('pregunta con un cliente sin NIT y, con motivo, lo que no cuadra va en el renglón mayor', async () => {
    await apartar();
    const ventas = [await e.venta('10.00'), await e.venta('20.00')];
    const pedido = (cambios: Record<string, unknown>) =>
      conFactura(e, {
        ...{ tipoDte: 'FPEQ', clienteId: e.sinNit, total: '31.00', condicion: 'contado', lineas: [] },
        ...cambios,
      });
    const deLasVentas = { ventasAnotadas: ventas.map(({ id }) => id), facturaDelDia: true };

    const pregunta = await e.dueno.post(
      REGISTRAR_CON_FACTURA,
      pedido({ lineas: [{ productoId: e.productoId, cantidad: '1', precioUnitario: '31.00' }] }),
    );
    const sinMotivo = await e.dueno.post(REGISTRAR_CON_FACTURA, pedido(deLasVentas));
    const ligada = await e.dueno.post(
      REGISTRAR_CON_FACTURA,
      pedido({ ...deLasVentas, motivoDeLaFacturaDelDia: 'Falta anotar una venta' }),
    );

    expect(pregunta.cuerpo.error.detalles.delDia, JSON.stringify(pregunta.cuerpo)).toMatchObject({ cuantas: 2 });
    expect(sinMotivo.estado).toBeGreaterThanOrEqual(400);
    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);
    expect(await regularizacionDe(ventas[1]!.id)).toMatchObject({ diferencia: '1.00', monto: '20.00' });
  });
});

/** Dos combos de Q20.00 (tres componentes, para que haya centavos que repartir) y vuelve uno: quedan Q20.00. */
async function dosCombosYVuelveUno(comboId: string) {
  const venta = await e.venta('20.00', {
    lineas: [{ productoId: comboId, cantidad: '2' }],
    pagos: [{ medioId: e.medios.efectivo, monto: '40.00' }],
  });
  const devolucion = await devolver(
    e,
    venta.id,
    pedidoDeDevolucion([{ lineaId: venta.lineas[0]!.id, cantidad: '1' }], {
      ...{ medioId: e.medios.efectivo, recibidoPor: 'Juan Pérez', quien: e.dueno },
    }),
  );
  expect(devolucion.estado, JSON.stringify(devolucion.cuerpo)).toBe(201);
  return venta;
}

/** El tercer componente es de otro concepto: sus renglones del Libro no se juntan con los dos primeros. */
async function crearCombo(): Promise<string> {
  const delMaiz = await conceptoDelMaiz(e);
  const otro = await e.cuenta.propietario.post('/api/libro-de-ventas/conceptos-de-ingreso', {
    ...{ nombre: 'Venta de abarrotes', tipo: 'bien', activo: true },
  });
  expect(otro.estado, JSON.stringify(otro.cuerpo)).toBe(201);
  const escenario = e as unknown as EscenarioConDescarga;
  const datos = { tipo: 'bien_sin_existencia', fueraDeBodega: true, precio: '7.00' };
  const componentes = [];
  for (const conceptoDeIngresoId of [delMaiz, delMaiz, otro.cuerpo.id as string]) {
    const productoId = await crearProducto(escenario, { ...datos, conceptoDeIngresoId });
    componentes.push({ productoId, cantidad: '1' });
  }
  return crearProducto(escenario, { tipo: 'combo', precio: '20.00', componentes });
}

describe('un combo devuelto en parte', () => {
  it('desde «Venta con factura» llega al Libro por su neto, sin motivo y con motivo', async () => {
    await apartar();
    const comboId = await crearCombo();
    const registrar = async (total: string, cambios: Record<string, unknown> = {}) => {
      const venta = await dosCombosYVuelveUno(comboId);
      const respuesta = await e.dueno.post(
        REGISTRAR_CON_FACTURA,
        conFactura(e, {
          ...{ tipoDte: 'FPEQ', clienteId: e.sinNit, total, condicion: 'contado', lineas: [] },
          ...{ ventasAnotadas: [venta.id], facturaDelDia: true, ...cambios },
        }),
      );
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
      // Q13.33 de un concepto y Q6.67 del otro; lo que no cuadra va en el renglón mayor.
      const mayor = total === '21.00' ? '14.33' : '13.33';
      expect(await renglonesDeLaFacturaDe(venta.id)).toEqual(['6.67', mayor]);
      return enElLibro(venta.id);
    };
    const motivo = { motivoDeLaFacturaDelDia: 'Falta anotar una venta' };

    expect(await registrar('20.00')).toEqual({ total: '20.00', diferencia: '0.00' });
    expect(await registrar('20.00', motivo)).toEqual({ total: '20.00', diferencia: '0.00' });
    expect(await registrar('21.00', motivo)).toEqual({ total: '21.00', diferencia: '1.00' });
  });
});

describe('quinientas ventas', () => {
  it('caben en una factura del día y una más no', async () => {
    await apartar();
    const primera = await e.venta('1.00');
    const ids = [primera.id, ...(await copiarVenta(primera.id, 500))];

    const pasadas = await e.factura('501.00', { ventas: ids.map((id) => ({ id })) });
    expect(pasadas.estado).toBe(400);

    const ligada = await e.factura('500.00', { ventas: ids.slice(0, 500).map((id) => ({ id })) });
    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);
  });
});
