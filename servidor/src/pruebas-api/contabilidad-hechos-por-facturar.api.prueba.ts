/**
 * «Me llegó» en Contabilidad (ME-LLEGO, B4), de punta a punta: la cuenta que falta deja el hecho esperando, las
 * partidas de anotar, ligar, desligar, devolver y dar de baja, el cuadre y lo que dice el cierre del mes.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { diferenciasDeCadaMes } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { deMes, cerrarMes, revisar } from './soporte/escenario-de-cierre-mensual.js';
import { revisarMes } from './soporte/escenario-de-cierres.js';
import { EscenarioDeContabilidadPorFacturar } from './soporte/escenario-de-contabilidad-por-facturar.js';
import { consultar, haceDias, HOY } from './soporte/escenario-de-documentos.js';
import type { EscenarioDeHechosDeInventarios, NombreDeCuenta } from './soporte/escenario-de-hechos-de-inventarios.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';
import { bien, RUTA_LIGAS } from './soporte/escenario-de-ligas.js';
import { anotar, cuerpoDeDevolucion, RUTA_POR_FACTURAR } from './soporte/escenario-de-por-facturar.js';
import {
  lineaDeInventario,
  registrarDocumento,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;
let e: EscenarioDeRecepciones;
let c: EscenarioDeContabilidadPorFacturar;
const CODIGOS_NUEVOS = ['entradas_sin_factura', 'entradas_sin_precio', 'compras_y_entradas_sin_ligar'];

beforeAll(async () => {
  c = await EscenarioDeContabilidadPorFacturar.preparar(entorno);
  ({ h, e } = c);
});

afterAll(async () => {
  expect(await cuadreDelKardex(h.e.cuenta.empresaId)).toEqual([]);
});

const hallazgosNuevos = (revision: { hallazgos: { codigo: string; nivel: string; mensaje: string }[] }) =>
  revision.hallazgos.filter(({ codigo }) => CODIGOS_NUEVOS.includes(codigo));

const MES_DE_HOY = [Number(HOY.slice(5, 7)), Number(HOY.slice(0, 4))] as const;

describe('quien no usa «Me llegó»', () => {
  it('no ve nada nuevo en la revisión del mes ni en las cuadraturas', async () => {
    expect(hallazgosNuevos(await revisar(h.propietario, ...MES_DE_HOY))).toEqual([]);
    const cuadraturas = await h.propietario.get(`/api/contabilidad/reportes/cuadraturas?corte=${HOY}`);

    expect(JSON.stringify(cuadraturas.cuerpo)).not.toMatch(/por facturar|mercaderia_recibida/i);
  });
});

describe('anotar y ligar', () => {
  it('sin la cuenta del rol el hecho espera y no cae al puente; con ella se asienta (caso 3)', async () => {
    const antes = await Promise.all([h.saldo('inventario'), h.saldo('puente')]);
    await c.llego();

    expect(await h.hechosConError()).toMatchObject([{ nombre: 'inventarios.entrada_por_facturar_registrada' }]);
    expect(await Promise.all([h.saldo('inventario'), h.saldo('puente')])).toEqual(antes);

    await c.enlazarPorFacturar();
    await bien(h.propietario.post('/api/contabilidad/hechos/reprocesar', {}));

    expect(await h.hechosConError()).toEqual([]);
    expect(await h.saldo('inventario')).toBe(antes[0]! + 1_000_000);
    expect(await c.deuda()).toBe(-1_000_000);
    expect([await h.saldo('iva'), await h.saldo('puente')]).toEqual([0, antes[1]]);
  });

  it('cuesta más y 30 de 40 ya salieron: la diferencia se reparte y no se cuenta dos veces (casos 4 y 25)', async () => {
    const { articuloId, movimientoId } = await c.llego();
    await c.sacar(articuloId, '30');
    let liga = {} as Awaited<ReturnType<typeof c.ligar>>;

    const alLigar = await c.cambios(['inventario', 'gasto', 'puente', 'iva', 'proveedores'], async () => {
      liga = await c.ligar(movimientoId, '11424.00');
    });

    expect(alLigar).toEqual([5_000, 15_000, 0, 122_400, -1_142_400, 1_000_000]);
    const alDesligar = await c.cambios(['inventario', 'gasto', 'puente'], () =>
      bien(h.propietario.post(`${RUTA_LIGAS}/${liga.ligaId}/anular`, { motivo: 'No era esa' })),
    );
    expect(alDesligar).toEqual([-5_000, -15_000, 1_020_000, -1_000_000]);
    // Se vuelve a ligar: una factura sin ligar del proveedor no dejaría dar de baja más adelante.
    await c.ligarLaFactura(movimientoId, liga.factura);
  });

  it('cuesta menos: la rebaja baja la bodega y lo salido (caso 6)', async () => {
    const { articuloId, movimientoId } = await c.llego();
    await c.sacar(articuloId, '30');

    const alLigar = await c.cambios(['inventario', 'gasto', 'puente'], () => c.ligar(movimientoId, '10976.00'));

    expect(alLigar).toEqual([-5_000, -15_000, 0, 1_000_000]);
  });
});

describe('devolver y dar de baja', () => {
  it('lo devuelto sale al costo de su entrada y baja lo por facturar (caso 14)', async () => {
    const { articuloId } = await c.llego('2688.00', '10');
    const { entrada, movimientoId } = await c.llego('11200.00', '40', { articulo: articuloId });

    const alDevolver = await c.cambios(['inventario', 'costo'], () =>
      bien(
        h.propietario.post(`${RUTA_POR_FACTURAR}/${entrada.id}/devoluciones`, cuerpoDeDevolucion(movimientoId, '5')),
      ),
    );

    expect(alDevolver).toEqual([-125_000, 0, 125_000]);
  });

  it('una entrada atrasada cambia el costo de lo ya devuelto y el recálculo se asienta', async () => {
    const primera = await c.llego('2800.00', '10', { fecha: haceDias(10) });
    await c.llego('2688.00', '10', { articulo: primera.articuloId, fecha: haceDias(9) });
    await c.sacar(primera.articuloId, '10', haceDias(8));
    const ruta = `${RUTA_POR_FACTURAR}/${primera.entrada.id}/devoluciones`;
    await bien(h.propietario.post(ruta, cuerpoDeDevolucion(primera.movimientoId, '10')));

    const alAtrasar = await c.cambios(['inventario', 'gasto', 'costo'], () =>
      c.llego('1344.00', '5', { articulo: primera.articuloId, fecha: haceDias(10) }),
    );

    // La salida baja de 2,450 a 2,440 y lo devuelto sube de 2,450 a sus 2,500, sin residuo.
    expect(alAtrasar).toEqual([116_000, -1_000, 5_000, -120_000]);
    expect(await h.hechosConError()).toEqual([]);
  });

  const darDeBaja = (entradaId: string, movimientoId: string, claseDeBaja: string) =>
    bien(
      c.otraPersona.post(`${RUTA_POR_FACTURAR}/${entradaId}/bajas`, {
        claveDeIdempotencia: randomUUID(),
        ...{ fecha: HOY, claseDeBaja, motivo: 'No la van a cobrar', soporte: 'Correo del vendedor' },
        renglones: [{ movimientoDeEntradaId: movimientoId, cantidad: '10' }],
      }),
    );

  const deshacer = async (entradaId: string) => {
    const ficha = await bien(h.propietario.get(`${RUTA_POR_FACTURAR}/${entradaId}`));
    await bien(c.otraPersona.post(`${RUTA_POR_FACTURAR}/bajas/${ficha.bajas[0].bajaId}/anular`, { motivo: 'Sí va' }));
  };

  it('la bonificación baja el costo en bodega y en lo salido; el regalo es otro ingreso (caso 21)', async () => {
    const bonificada = await c.llego();
    await c.sacar(bonificada.articuloId, '30');
    const regalada = await c.llego();
    const cuentas: NombreDeCuenta[] = ['inventario', 'gasto', 'ingresos'];

    const conBonificacion = await c.cambios(cuentas, () =>
      darDeBaja(bonificada.entrada.id, bonificada.movimientoId, 'bonificacion'),
    );
    const conRegalo = await c.cambios(cuentas, () => darDeBaja(regalada.entrada.id, regalada.movimientoId, 'regalo'));

    expect(conBonificacion).toEqual([-62_500, -187_500, 0, 250_000]);
    expect(conRegalo).toEqual([0, 0, -250_000, 250_000]);
    expect(await c.cambios(cuentas, () => deshacer(bonificada.entrada.id))).toEqual([62_500, 187_500, 0, -250_000]);
    expect(await c.cambios(cuentas, () => deshacer(regalada.entrada.id))).toEqual([0, 0, 250_000, -250_000]);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('anular lo anotado quita su partida', async () => {
    const { entrada } = await c.llego();

    const alAnular = await c.cambios(['inventario'], () =>
      bien(h.propietario.post(`${RUTA_POR_FACTURAR}/${entrada.id}/anular`, { motivo: 'Anotada por error' })),
    );

    expect(alAnular).toEqual([-1_000_000, 1_000_000]);
  });
});

describe('cuadre y cierre', () => {
  it('la función del saldo no devuelve nada sin la empresa de la transacción', async () => {
    const filas = await comoPropietario('select * from inventarios.por_facturar_al($1::date)', [HOY]);

    expect(filas).toEqual([]);
  });

  it('lo por facturar, el puente y el inventario cuadran en cada mes', async () => {
    expect(await diferenciasDeCadaMes(h.propietario, '2026-01-01')).toEqual([]);
  });

  it('el mes avisa lo que sigue sin factura y pide motivo si el mismo proveedor tiene compras sin ligar', async () => {
    const sinCompra = hallazgosNuevos(await revisar(h.propietario, ...MES_DE_HOY));
    expect(sinCompra.map(({ codigo, nivel }) => [codigo, nivel])).toEqual([['entradas_sin_factura', 'aviso']]);

    await registrarDocumento(e, { nitEmisor: c.nit, lineas: [lineaDeInventario(e)] });

    const conCompra = hallazgosNuevos(await revisar(h.propietario, ...MES_DE_HOY));
    expect(conCompra.map(({ codigo, nivel }) => [codigo, nivel])).toEqual([
      ['entradas_sin_factura', 'aviso'],
      ['compras_y_entradas_sin_ligar', 'pide_motivo'],
    ]);
  });

  it('el cierre del inventario bloquea lo anotado sin precio y avisa lo que no tiene factura', async () => {
    await anotar(e, [{ cantidad: '2', monto: null }], { fecha: '2026-01-15' });
    await anotar(e, [{ cantidad: '1', monto: '112.00' }], { fecha: '2026-01-16' });

    const revision = await bien(revisarMes(h.propietario, '2026-01-01'));

    expect(revision.hallazgos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ codigo: 'entradas_sin_precio', nivel: 'bloquea', cantidad: 1 }),
        expect.objectContaining({ codigo: 'entradas_sin_factura', nivel: 'aviso', cantidad: 1 }),
      ]),
    );
  });

  it('factura de enero conocida con enero cerrado: liga y ajuste van a febrero y enero no cambia (casos 23 y 24)', async () => {
    const articuloId = await crearArticulo(h.propietario, e.referencias);
    const entrada = await anotar(e, [{ articuloId, cantidad: '40', monto: '11200.00' }], { fecha: '2026-01-28' });
    const factura = await registrarDocumento(e, {
      nitEmisor: c.nit,
      lineas: [lineaDeInventario(e, '11424.00')],
      fechaEmision: '2026-01-30',
      fechaRecepcion: '2026-01-31',
    });
    const cerrado = await cerrarMes(h.propietario, 1, { motivo: 'Cierre de enero' });
    expect(cerrado.estado, `${deMes(1)} ${JSON.stringify(cerrado.cuerpo)}`).toBe(200);
    const deEnero = () =>
      consultar<{ total: string }>(
        `select coalesce(sum(debe), 0)::text as total from contabilidad.lineas_de_partida l
           join contabilidad.partidas p on p.id = l.partida_id
          where p.empresa_id = $1 and p.estado = 'contabilizada' and p.fecha between '2026-01-01' and '2026-01-31'`,
        [h.e.cuenta.empresaId],
      );
    const antes = await deEnero();

    const liga = await c.ligarLaFactura(entrada.porFacturar[0].movimientoId, factura);

    expect(liga.fecha).toBe('2026-02-01');
    const fechas = await consultar<{ fecha: string }>(
      `select distinct fecha::text as fecha from contabilidad.partidas
        where origen_modulo = 'inventarios.facturas-de-entradas' and origen_documento_id = $1`,
      [liga.ligaId],
    );
    expect(fechas).toEqual([{ fecha: '2026-02-01' }]);
    expect(await deEnero()).toEqual(antes);
  });
});
