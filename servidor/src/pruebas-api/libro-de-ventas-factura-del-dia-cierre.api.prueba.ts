/**
 * D1-i, cierre: anular una devolución de una venta que va en la factura del día, la diferencia con cajas que no se ven,
 * dos cajas con un cajero que ve una, y el IVA que rebaja cada devolución (D6).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa } from './soporte/escenario-de-documentos.js';
import { anularDevolucion, devolucionesDe, devolver, pedidoDeDevolucion } from './ventas-con-devolucion.soporte.js';
import { crearProducto, ponerBodegaEnLaCaja, type EscenarioConDescarga } from './ventas-con-descarga.soporte.js';
import { conceptoDelMaiz, sofiaEnOtraCaja } from './ventas-ligadas.soporte.js';
import { prepararFacturaDelDia, type EscenarioDelDia } from './ventas-del-dia.soporte.js';
import { AUTORIZACIONES, TURNOS } from './ventas-y-cobros.soporte.js';
import { CONTRASENA_DE_PRUEBA } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDelDia;

beforeAll(async () => {
  e = await prepararFacturaDelDia(entorno, 'facturadeldiacierre');
  for (const permiso of ['devolver', 'anular-devolucion']) {
    await comoPropietario(
      `insert into core.usuario_permisos (cuenta_id, usuario_id, permiso)
       select $1, id, $3 from core.usuarios where usuario = $2`,
      [e.cuenta.cuentaId, e.usuarioDelEncargado, `cuentas-por-cobrar.ventas.${permiso}`],
    );
  }
});

/** Las de pruebas anteriores dejan de contar: la factura del día solo junta las de pequeño contribuyente. */
const apartar = () =>
  comoPropietario(`update cuentas_por_cobrar.ventas set regimen_iva = 'general' where empresa_id = $1`, [
    e.cuenta.empresaId,
  ]);

type Venta = { id: string; lineas: { id: string }[] };

async function devolverUnidades(venta: Venta, cantidad: string) {
  const respuesta = await devolver(
    e,
    venta.id,
    pedidoDeDevolucion([{ lineaId: venta.lineas[0]!.id, cantidad }], {
      ...{ medioId: e.medios.efectivo, recibidoPor: 'Juan Pérez', quien: e.dueno },
    }),
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string; total: string };
}

const anular = (devolucion: { id: string; total: string }) => anularDevolucion(e, devolucion, { quien: e.dueno });

const facturar = async (venta: Venta, total: string) => {
  const respuesta = await e.factura(total, { ventas: [venta] });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return `DIA-${respuesta.cuerpo.documento.numero}`;
};

/** Cuatro unidades de Q10.00: una venta de Q40.00. */
const ventaDeCuarenta = () => e.venta('10.00', {}, '4');

describe('anular una devolución de una venta que va en la factura del día', () => {
  it('la devuelta antes de la factura no se anula, y nombra la factura', async () => {
    await apartar();
    const venta = await ventaDeCuarenta();
    const antes = await devolverUnidades(venta, '2');
    const factura = await facturar(venta, '20.00');

    const rechazo = await anular(antes);

    expect(rechazo.cuerpo.error.codigo, JSON.stringify(rechazo.cuerpo)).toBe('devolucion_en_factura_del_dia');
    expect(rechazo.cuerpo.error.mensaje).toContain(`factura del día ${factura} por Q20.00, sin lo devuelto`);
    expect(rechazo.cuerpo.error.mensaje).toContain('Q20.00 quedarían sin factura');
  });

  it('la devuelta después de la factura sí', async () => {
    await apartar();
    const venta = await ventaDeCuarenta();
    await facturar(venta, '40.00');

    const anulada = await anular(await devolverUnidades(venta, '2'));

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
  });

  it('con una antes y otra después, solo se anula la que no pasa de lo incluido', async () => {
    await apartar();
    const venta = await ventaDeCuarenta();
    const deVeinte = await devolverUnidades(venta, '2');
    await facturar(venta, '20.00');
    const deDiez = await devolverUnidades(venta, '1');

    const laDeVeinte = await anular(deVeinte);
    const laDeDiez = await anular(deDiez);

    expect(laDeVeinte.cuerpo.error.codigo, JSON.stringify(laDeVeinte.cuerpo)).toBe('devolucion_en_factura_del_dia');
    expect(laDeDiez.estado, JSON.stringify(laDeDiez.cuerpo)).toBe(200);
  });
});

/** Un combo de Q20.00 con dos componentes de Q10.00; devuelve su id. */
async function crearCombo(): Promise<string> {
  const escenario = e as unknown as EscenarioConDescarga;
  const conceptoDeIngresoId = await conceptoDelMaiz(e);
  const componente = () =>
    crearProducto(escenario, {
      ...{ tipo: 'bien_sin_existencia', fueraDeBodega: true, precio: '10.00', conceptoDeIngresoId },
    });
  const componentes = [await componente(), await componente()].map((productoId) => ({ productoId, cantidad: '1' }));
  return crearProducto(escenario, { tipo: 'combo', precio: '20.00', componentes });
}

describe('anular la devolución de un combo que va en la factura del día', () => {
  let comboId: string;

  beforeAll(async () => {
    comboId = await crearCombo();
  });

  /** Dos combos de Q20.00: una venta de Q40.00. */
  const ventaDeDosCombos = () =>
    e.venta('20.00', {
      lineas: [{ productoId: comboId, cantidad: '2' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '40.00' }],
    });

  it('la devuelta después de la factura sí: los componentes no cuentan otra vez', async () => {
    await apartar();
    const venta = await ventaDeDosCombos();
    await facturar(venta, '40.00');

    const anulada = await anular(await devolverUnidades(venta, '1'));

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
  });

  it('la devuelta antes no, y dice lo que de verdad quedaría sin factura', async () => {
    await apartar();
    const venta = await ventaDeDosCombos();
    const antes = await devolverUnidades(venta, '1');
    await facturar(venta, '20.00');

    const rechazo = await anular(antes);

    expect(rechazo.cuerpo.error.codigo, JSON.stringify(rechazo.cuerpo)).toBe('devolucion_en_factura_del_dia');
    expect(rechazo.cuerpo.error.mensaje).toContain('Q20.00 quedarían sin factura');
  });
});

/** Una segunda caja del mismo establecimiento, con su turno; y una venta de Q10.00 en ella. */
async function ventaEnOtraCaja(cajaId: string): Promise<Venta> {
  const turno = await e.cuenta.propietario.post(TURNOS, { cajaId, fondoInicial: '100.00' });
  expect(turno.estado, JSON.stringify(turno.cuerpo)).toBe(201);
  return e.venta('10.00', { cajaId });
}

describe('dos cajas y quien ve una', () => {
  let sofia: Awaited<ReturnType<typeof sofiaEnOtraCaja>>;

  beforeAll(async () => {
    sofia = await sofiaEnOtraCaja(e, ['libro-de-ventas.documentos.crear', 'cuentas-por-cobrar.ventas.devolver']);
    const escenario = e as unknown as EscenarioConDescarga;
    await ponerBodegaEnLaCaja(escenario, sofia.cajaId, 'Caja dos');
    // Quien autoriza también trabaja con la segunda caja.
    await comoPropietario(
      `insert into cuentas_por_cobrar.accesos_a_cajas (caja_id, usuario_id, empresa_id)
       select $1, id, $3 from core.usuarios where usuario = $2 on conflict do nothing`,
      [sofia.cajaId, e.usuarioDelEncargado, e.cuenta.empresaId],
    );
    // Devolver mercadería pide ver la bodega de donde salió.
    await comoPropietario(
      `insert into inventarios.accesos_a_bodegas (bodega_id, usuario_id, empresa_id)
       select $1, u.usuario_id, $3 from core.usuario_roles u
       join cuentas_por_cobrar.accesos_a_cajas c on c.usuario_id = u.usuario_id where c.caja_id = $2
       on conflict do nothing`,
      [escenario.bodegaId, sofia.cajaId, e.cuenta.empresaId],
    );
  });

  it('con ventas en cajas que no ve no registra con diferencia; justo por las suyas sí', async () => {
    await apartar();
    await e.venta('10.00');
    const suya = await ventaEnOtraCaja(sofia.cajaId);
    const motivo = { motivoDeLaFacturaDelDia: 'Falta anotar una venta', quien: sofia.cliente };

    const deMas = await e.factura('15.00', { ventas: [suya], ...motivo });
    const deMenos = await e.factura('9.00', { ventas: [suya], ...motivo });
    const justa = await e.factura('10.00', { ventas: [suya], quien: sofia.cliente });

    expect(deMas.cuerpo.error.mensaje, JSON.stringify(deMas.cuerpo)).toContain('alguien que las vea');
    expect(deMenos.cuerpo.error.mensaje, JSON.stringify(deMenos.cuerpo)).toContain('alguien que las vea');
    expect(justa.estado, JSON.stringify(justa.cuerpo)).toBe(201);
  });

  it('en una factura del día de las dos cajas devuelve la venta de la suya', async () => {
    await apartar();
    const ajena = await e.venta('10.00');
    const suya = await e.venta('10.00', { cajaId: sofia.cajaId });
    const ligada = await e.factura('20.00', { ventas: [ajena, suya] });
    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);

    // El turno de su caja es de ella: de uno ajeno la devolución pide que su responsable la acepte.
    const { id } = (await sofia.cliente.get('/api/sesion')).cuerpo.usuario;
    await comoPropietario('update cuentas_por_cobrar.turnos set responsable_id = $2 where caja_id = $1', [
      sofia.cajaId,
      id,
    ]);
    const pedido = pedidoDeDevolucion([{ lineaId: suya.lineas[0]!.id, cantidad: '1' }], {
      ...{ medioId: e.medios.efectivo, recibidoPor: 'Juan Pérez' },
    });
    const autorizacion = await sofia.cliente.post(AUTORIZACIONES, {
      ...{ cajaId: sofia.cajaId, accion: 'devolver_venta', monto: null },
      ...{ usuario: e.usuarioDelEncargado, contrasena: CONTRASENA_DE_PRUEBA },
      devolucionDeVenta: { ...pedido, ventaId: suya.id },
    });
    const devuelta = await sofia.cliente.post(devolucionesDe(suya.id), {
      ...pedido,
      autorizacionId: autorizacion.cuerpo.autorizacionId,
    });

    expect(devuelta.estado, JSON.stringify([autorizacion.cuerpo, devuelta.cuerpo])).toBe(201);
  });
});

const ivaDeLasDevoluciones = async (ventaId: string) =>
  (
    await comoPropietario<{ iva: string; estado: string }>(
      `select l.iva_rebajado::text as iva, d.estado from cuentas_por_cobrar.lineas_de_devolucion l
       join cuentas_por_cobrar.devoluciones_de_venta d on d.id = l.devolucion_id
       where l.venta_id = $1 order by d.numero`,
      [ventaId],
    )
  ).map(({ iva, estado }) => [iva, estado]);

describe('el IVA que rebaja cada devolución en el régimen general (D6)', () => {
  it('las dos mitades suman el IVA de la venta, y al volver a devolver sale lo mismo', async () => {
    await configurarEmpresa(e.cuenta, { regimenIva: 'general' });
    const venta = await e.venta('5.00', {}, '2');

    const primera = await devolverUnidades(venta, '1');
    await devolverUnidades(venta, '1');
    expect(await ivaDeLasDevoluciones(venta.id)).toEqual([
      ['0.53', 'vigente'],
      ['0.54', 'vigente'],
    ]);

    expect((await anular(primera)).estado).toBe(200);
    await devolverUnidades(venta, '1');

    expect(await ivaDeLasDevoluciones(venta.id)).toEqual([
      ['0.53', 'anulada'],
      ['0.54', 'vigente'],
      ['0.53', 'vigente'],
    ]);
  });
});
