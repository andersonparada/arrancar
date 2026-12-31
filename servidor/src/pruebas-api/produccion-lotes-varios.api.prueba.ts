/** PRO-8c: guardar y anular lotes de varios productos (`PRODUCCION-VARIOS.md` §12, casos A, B, C, F, G y H). */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { aprobarAjuste, fijarVariable } from './soporte/escenario-de-ajustes.js';
import { salida } from './soporte/escenario-de-kardex.js';
import { FECHA, ORDENES, anotar, anular, prepararLotes, saldoDe } from './soporte/escenario-de-lotes.js';
import {
  CANAL,
  PESOS,
  comprarBase,
  costosDe,
  loteDeVarios,
  prepararDespiece,
  valorDe,
  type Despiece,
} from './soporte/escenario-de-lotes-de-varios.js';
import { articulo, type EscenarioDeProduccion } from './soporte/escenario-de-produccion.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import type { ClienteApi } from './soporte/cliente-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeProduccion;
let aprobador: ClienteApi;
let litro: string;

beforeAll(async () => {
  ({ e, aprobador } = await prepararLotes(entorno, 'lotesdevarios'));
  const unidades = (await e.cuenta.propietario.get('/api/inventarios/unidades')).cuerpo;
  litro = unidades.find((u: { nombre: string }) => u.nombre === 'Litro').id;
});

const propietario = () => e.cuenta.propietario;

async function canal(): Promise<Despiece> {
  const d = await prepararDespiece(e, { salen: CANAL });
  await comprarBase(e, d);
  return d;
}

const COSTOS_A = {
  ...{ lomos: '1589.90', primera: '3069.88', segunda: '2543.84' },
  ...{ costilla: '1036.38', hueso: '340.00', sebo: '60.00' },
};

const vender = async (articuloId: string, cantidad: string) => {
  const datos = { bodegaId: e.bodegaId, fecha: FECHA, renglones: [{ articuloId, cantidad }] };
  const respuesta = await salida(propietario(), e, datos);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
};

describe('guardar un lote de varios productos', () => {
  it('A: el costo se reparte al centavo, cada cosa entra a la bodega y la venta sale a su costo', async () => {
    const d = await canal();

    const { orden, avisos } = await anotar(propietario(), loteDeVarios(e, d));

    expect(avisos).toEqual([]);
    expect(orden).toMatchObject({
      ...{ rinde: 'varios', articuloId: null, cantidadPreparada: '480.0000', cantidadProducida: '0' },
      costos: { costoTotal: '8640.00', costoPorUnidad: null, sobrantesValenMasQueElLote: false },
    });
    expect(costosDe(d, orden)).toEqual(COSTOS_A);
    expect(orden.productos[0]).toMatchObject({ precioUsado: '45.000000', origenDelPrecio: 'receta' });
    expect(await valorDe(d.base)).toBe('0.00');
    await vender(d.ids.lomos!, '20');
    expect(await valorDe(d.ids.lomos!)).toBe('883.28');
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
    const lista = (await propietario().get(ORDENES)).cuerpo;
    expect(lista[0]).toMatchObject({ id: orden.id, rinde: 'varios', cantidadPreparada: '480.0000' });
    expect((await propietario().get(`${ORDENES}/${orden.id}`)).cuerpo.productos).toHaveLength(6);
  });

  it('C: lo dañado entra con su costo y sale por un ajuste; anular lo devuelve todo', async () => {
    const d = await canal();
    const datos = loteDeVarios(e, d, { salieron: { ...PESOS, segunda: '110' }, danado: { segunda: '10' } });

    const { orden } = await anotar(propietario(), datos);
    expect((await aprobarAjuste(aprobador, orden.perdidas[0].ajusteId)).estado).toBe(200);

    expect(costosDe(d, orden)).toEqual(COSTOS_A);
    expect(await valorDe(d.ids.segunda!)).toBe('2331.85');
  });

  it('H: si lo de poco valor vale más que el lote, lo principal queda en cero y se avisa', async () => {
    const d = await prepararDespiece(e, { salen: CANAL, normal: null });
    await comprarBase(e, d, { cantidad: '480', costoTotal: '10.00' });
    const salieron = { lomos: '45', hueso: '85', sebo: '30' };

    const { orden, avisos } = await anotar(propietario(), loteDeVarios(e, d, { salieron }));

    expect(costosDe(d, orden)).toEqual({ lomos: '0.00', hueso: '8.50', sebo: '1.50' });
    expect(avisos[0]).toContain('vale más que lo que costó el lote');
    expect(orden.costos.sobrantesValenMasQueElLote).toBe(true);
  });

  it('F: de 100 litros de leche, queso, crema y suero; con otra unidad y lotes con vencimiento', async () => {
    const conLote = { manejaLotes: true, manejaVencimiento: true };
    const d = await prepararDespiece(e, {
      ...{ tanda: '100', unidadId: litro, normal: '3.5' },
      salen: [
        { nombre: 'queso', precio: '22', articulo: conLote, diasDeVida: 15 },
        { nombre: 'crema', precio: '20', articulo: conLote, diasDeVida: 7 },
        { nombre: 'suero', precio: '0.2', clase: 'subproducto', unidadId: litro },
      ],
    });
    await comprarBase(e, d, { cantidad: '100', costoTotal: '380.00' });
    const salieron = { queso: '28.5', crema: '6.5', suero: '83' };

    const { orden } = await anotar(propietario(), loteDeVarios(e, d, { usada: '100', salieron }));

    expect(costosDe(d, orden)).toEqual({ queso: '300.99', crema: '62.41', suero: '16.60' });
    expect(orden.productos.map((p: { venceEl: string | null }) => p.venceEl)).toEqual([
      '2027-01-12',
      '2027-01-04',
      null,
    ]);
    expect(orden.productos[0].loteCodigo).toBe(`L-${orden.numero}`);
  });

  it('G: el tocino del cerdo pasa a chicharrón y manteca en un segundo lote', async () => {
    const cerdo = await prepararDespiece(e, {
      ...{ tanda: '165', normal: '97' },
      salen: [
        { nombre: 'carne', precio: '26' },
        { nombre: 'tocino', precio: '13' },
        { nombre: 'cabeza', precio: '8', clase: 'subproducto' },
      ],
    });
    await comprarBase(e, cerdo, { cantidad: '165', costoTotal: '2310.00' });
    const salieron = { carne: '99', tocino: '35', cabeza: '26' };
    const primero = await anotar(propietario(), loteDeVarios(e, cerdo, { usada: '165', salieron }));
    expect(costosDe(cerdo, primero.orden)).toEqual({ carne: '1786.25', tocino: '315.75', cabeza: '208.00' });
    const frito = await prepararDespiece(e, {
      ...{ tanda: '35', normal: null, base: cerdo.ids.tocino! },
      salen: [
        { nombre: 'chicharron', precio: '40' },
        { nombre: 'manteca', precio: '10' },
      ],
    });

    const datos = loteDeVarios(e, frito, { usada: '35', salieron: { chicharron: '12', manteca: '18' } });
    const segundo = await anotar(propietario(), datos);

    expect(costosDe(frito, segundo.orden)).toEqual({ chicharron: '229.64', manteca: '86.11' });
  });

  it('«Se perdió todo»: nada entra y lo perdido sale por su ajuste', async () => {
    const d = await canal();
    const consumos = [{ renglonId: d.renglonId, articuloId: d.base, perdida: '480', causa: 'caso_fortuito' }];

    const { orden } = await anotar(propietario(), loteDeVarios(e, d, { salieron: {}, cambios: { consumos } }));

    expect(orden).toMatchObject({ cantidadPreparada: '480.0000', productos: [] });
    expect(orden.costos.costoTotal).toBe('0.00');
    expect(orden.perdidas).toHaveLength(1);
  });
});

describe('lo que no se guarda', () => {
  const rechazo = async (datos: object) => (await propietario().post(ORDENES, datos)).cuerpo.error;

  it('más peso del que entró, sin principal, un producto que es ingrediente y cantidades generales', async () => {
    const d = await canal();

    expect(await rechazo(loteDeVarios(e, d, { salieron: { ...PESOS, lomos: '82' } }))).toMatchObject({
      mensaje: 'Salieron 492 libras y solo entraron 480. Revise los pesos.',
    });
    expect((await rechazo(loteDeVarios(e, d, { salieron: { hueso: '85' } }))).mensaje).toContain('producto principal');
    expect((await rechazo(loteDeVarios(e, d, { salieron: {} }))).mensaje).toContain('producto principal');
    const circular = loteDeVarios(e, d, { cambios: { productos: [{ articuloId: d.base, cantidadBuena: '1' }] } });
    expect((await rechazo(circular)).mensaje).toContain('ingredientes');
    expect((await rechazo(loteDeVarios(e, d, { cambios: { cantidadProducida: '1' } }))).mensaje).toContain(
      'cada producto',
    );
    const extra = await articulo(e, e.unidades.libra);
    const uno = [{ articuloId: extra, cantidadBuena: '1' }];
    const conExtra = loteDeVarios(e, d, { cambios: { productos: uno, diferenciaConfirmada: true } });
    expect((await rechazo(conExtra)).mensaje).toContain('no tiene precio');
    expect(await saldoDe(d.base)).toMatchObject({ cantidad: '480.0000' });
  });

  it('en kilos y sin merma: 9 kg en tres de 3 kg se guardan aunque las libras redondeadas no calcen', async () => {
    const unidades = (await propietario().get('/api/inventarios/unidades')).cuerpo;
    const kilo: string = unidades.find((u: { nombre: string }) => u.nombre === 'Kilogramo').id;
    const salen = ['uno', 'dos', 'tres'].map((nombre) => ({ nombre, precio: '10', unidadId: kilo }));
    const d = await prepararDespiece(e, { salen, tanda: '9', unidadId: kilo, normal: null });
    await comprarBase(e, d, { cantidad: '9', costoTotal: '90.00' });
    const salieron = { uno: '3', dos: '3', tres: '3' };

    const { orden } = await anotar(propietario(), loteDeVarios(e, d, { usada: '9', salieron }));

    expect(costosDe(d, orden)).toEqual({ uno: '30.00', dos: '30.00', tres: '30.00' });
  });

  it('«¿Qué pasó?» por lo aprovechado, configurable en puntos', async () => {
    const d = await canal();
    const corto = loteDeVarios(e, d, { salieron: { ...PESOS, hueso: '52.6' } });

    expect(await rechazo(corto)).toMatchObject({
      codigo: 'falta_explicar_la_diferencia',
      detalles: { rendimiento: true, aprovechamiento: { forma: 'porcentaje', normal: 95 } },
    });
    const clave = 'produccion.lotes.puntos_de_aprovechamiento';
    await fijarVariable(entorno, e, { clave, valor: 10 });
    await anotar(propietario(), corto);
    await fijarVariable(entorno, e, { clave, valor: 3 });
  });
});

describe('quien no ve costos, el doble toque y dos a la vez', () => {
  it('guarda sin ver precios, costos ni avisos de dinero', async () => {
    const d = await prepararDespiece(e, { salen: CANAL, normal: null });
    await comprarBase(e, d, { cantidad: '480', costoTotal: '10.00' });
    const permisos = ['produccion.ordenes.crear', 'produccion.ordenes.ver'];
    const quien = { nombres: 'Cortador', apellidos: 'Planta', permisos };
    const cortador = await crearUsuarioConPermisos(entorno, e.cuenta, quien);
    const sesion = await cortador.get('/api/sesion');
    const accesos = `/api/inventarios/bodegas/accesos/${sesion.cuerpo.usuario.id}`;
    await propietario().put(accesos, { bodegaIds: [e.bodegaId] });
    const salieron = { lomos: '45', hueso: '85' };

    const { orden, avisos } = await anotar(cortador, loteDeVarios(e, d, { salieron }));

    expect(avisos).toEqual([]);
    expect(orden).not.toHaveProperty('costos');
    for (const dato of ['costo', 'costoPorUnidad', 'precioUsado']) expect(orden.productos[0]).not.toHaveProperty(dato);
  });

  it('el doble toque anota un solo lote y dos lotes a la vez no se estorban', async () => {
    const d = await canal();
    await comprarBase(e, d);
    const uno = loteDeVarios(e, d);

    const [a, b, c] = await Promise.all([uno, uno, loteDeVarios(e, d)].map((x) => anotar(propietario(), x)));

    expect(a.orden.id).toBe(b.orden.id);
    expect(c.orden.id).not.toBe(a.orden.id);
    expect(await saldoDe(d.base)).toMatchObject({ cantidad: '0.0000' });
    expect(await saldoDe(d.ids.lomos!)).toMatchObject({ cantidad: '90.0000' });
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });
});

describe('anular un lote de varios productos', () => {
  it('devuelve la canal y saca los cortes', async () => {
    const d = await canal();
    const { orden } = await anotar(propietario(), loteDeVarios(e, d));

    const anulado = await anular(propietario(), orden.id);

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await valorDe(d.base)).toBe('8640.00');
    expect(await valorDe(d.ids.lomos!)).toBe('0.00');
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });

  it('con lomo ya vendido no anula nada y dice cuál falta y cuánto', async () => {
    const d = await canal();
    const { orden } = await anotar(propietario(), loteDeVarios(e, d));
    await vender(d.ids.lomos!, '20');

    const respuesta = await anular(propietario(), orden.id);

    expect(respuesta.cuerpo.error.codigo).toBe('producto_ya_usado');
    expect(respuesta.cuerpo.error.mensaje).toContain('las 45 de «');
    expect(respuesta.cuerpo.error.mensaje).toContain('faltan 20');
    expect(await valorDe(d.ids.primera!)).toBe('3069.88');
  });
});
