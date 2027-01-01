import { describe, expect, it } from 'vitest';
import { armarRendimiento } from './rendimiento.js';
import type { LoteRendido, ProductoRendido } from './rendimiento-de-lote.js';

const libras = (n: number) => n * 10_000;

const producto = (nombre: string, cuanto: number, sePesa = true): ProductoRendido => ({
  ...{ articuloId: nombre, nombre, unidad: sePesa ? 'Libra' : 'Litro', clase: 'principal' },
  ...{ buena: libras(cuanto), danada: 0, libras: sePesa ? libras(cuanto) : null },
  ...{ costoCentavos: cuanto * 100, ventaCentavos: cuanto * 150 },
});

const res = (cambios: Partial<LoteRendido> = {}): LoteRendido => ({
  ...{
    ordenId: 'o1',
    numero: 1,
    fecha: '2026-12-01',
    recetaId: 'res',
    receta: 'Res',
    unidad: 'Libra',
    preparada: libras(100),
  },
  ...{ pesos: { entrada: libras(100), salida: libras(90) }, principal: null, normal: 95 },
  productos: [producto('Posta', 90)],
  ...cambios,
});

const leche = (litros: number, queso: number): LoteRendido => ({
  ...res({ recetaId: 'queso', receta: 'Queso', unidad: 'Litro', preparada: libras(litros), pesos: null, normal: 4 }),
  principal: { nombre: 'Queso', unidad: 'Libra', salio: libras(queso) },
  productos: [producto('Queso', queso), producto('Suero', 80, false)],
});

const seccion = (reporte: ReturnType<typeof armarRendimiento>, clave: string) =>
  reporte.secciones.find((s) => s.clave === clave)!.filas;

const armar = (lotes: LoteRendido[], verCostos = true) =>
  armarRendimiento({ lotes, hayPendiente: false }, { verCostos, tolerancias: { puntos: 3, porcentaje: 10 } });

describe('el rendimiento de varios lotes de una receta', () => {
  it('pesa cada lote por lo que le entró, y lo normal solo con los que lo tienen', () => {
    const grande = res({ numero: 2, preparada: libras(300), pesos: { entrada: libras(300), salida: libras(294) } });
    const reporte = armar([res(), { ...grande, normal: null }]);

    expect(seccion(reporte, 'recetas')).toMatchObject([
      { lotes: 2, entro: '400', salio: '384', merma: '16', real: '96', normal: '95', diferencia: '1.0 punto más' },
    ]);
  });

  it('en litros por libra divide el total entre el total, sin columnas de peso si nada se pesa entero', () => {
    const reporte = armar([leche(100, 25), leche(100, 20)]);

    expect(seccion(reporte, 'recetas')).toMatchObject([
      { real: '4.44', normal: '4', medida: 'litros por libra de queso' },
    ]);
    expect(reporte.columnas.map((c) => c.clave)).not.toContain('salio');
    expect(seccion(reporte, 'productos')).toMatchObject([
      { producto: 'Queso', rinde: '4.44', medida: 'litros por libra' },
      { producto: 'Suero', salio: '160', rinde: '1.25', medida: 'litros por litro' },
    ]);
  });

  it('dice lo aprovechado con dos decimales, igual que la ficha del lote', () => {
    const reporte = armar([res({ preparada: libras(480), pesos: { entrada: libras(480), salida: libras(455) } })]);

    expect(seccion(reporte, 'recetas')).toMatchObject([{ real: '94.79' }]);
    expect(seccion(reporte, 'productos')).toMatchObject([{ producto: 'Posta', rinde: '18.75' }]);
  });

  it('sin ver costos no viaja ningún monto', () => {
    const reporte = armar([res()], false);

    expect(reporte.totales).toBeNull();
    expect(JSON.stringify(reporte)).not.toMatch(/costo|venta|unitario/i);
  });
});

type Tolerancias = { puntos: number | null; porcentaje: number | null };
const DE_FABRICA: Tolerancias = { puntos: 3, porcentaje: 10 };

const juzgar = (lotes: LoteRendido[], tolerancias = DE_FABRICA) =>
  armarRendimiento({ lotes, hayPendiente: false }, { verCostos: false, tolerancias });
const filas = (lotes: LoteRendido[], tolerancias?: Tolerancias) =>
  juzgar(lotes, tolerancias).filas.map((fila) => fila.semaforo);
/** De 1000 libras, para que las décimas no se pierdan. */
const salida = (cuanto: number) => res({ pesos: { entrada: libras(1000), salida: libras(cuanto) } });

describe('si un lote rindió menos de lo normal', () => {
  it('en peso, menos aprovechado es peor, y de más fuera de los puntos pide revisar', () => {
    const lotes = [salida(900), salida(930), salida(950), salida(970), salida(990)];

    expect(juzgar(lotes).filas.map((fila) => [fila.resultado, fila.semaforo])).toEqual([
      ['Rindió menos de lo normal', 'menos'],
      ['Rindió un poco menos', 'un_poco_menos'],
      ['Lo normal', 'igual'],
      ['Rindió más de lo normal', 'mas'],
      ['Rindió más de lo normal', 'mucho_mas'],
    ]);
  });

  it('en litros por libra, usar más es rendir menos y la diferencia se dice con palabras', () => {
    const reporte = juzgar([leche(100, 20), leche(100, 24), leche(100, 30)]);

    expect(reporte.filas.map((fila) => [fila.semaforo, fila.diferencia])).toEqual([
      ['menos', 'usó 1.00 litro más por libra'],
      ['un_poco_menos', 'usó 0.17 litros más por libra'],
      ['mucho_mas', 'usó 0.67 litros menos por libra'],
    ]);
  });

  it('juzga con las cifras exactas: 92.04 contra 95 no llega a los 3 puntos', () => {
    expect(filas([salida(920.4), salida(920)])).toEqual(['un_poco_menos', 'menos']);
  });

  it('hasta 1 punto o 3 % de lo normal es lo normal', () => {
    expect(filas([salida(940), salida(960), salida(939)])).toEqual(['igual', 'igual', 'un_poco_menos']);
    expect(filas([leche(412, 100), leche(413, 100)])).toEqual(['igual', 'un_poco_menos']);
  });

  it('con una tolerancia menor que el piso, el piso baja a 1 punto o 1 %, nunca a cero', () => {
    const estrictas = { puntos: 0.5, porcentaje: 2 };

    expect(filas([salida(941), salida(939)], estrictas)).toEqual(['igual', 'menos']);
    expect(filas([leche(404, 100), leche(406, 100), leche(409, 100)], estrictas)).toEqual([
      'igual',
      'un_poco_menos',
      'menos',
    ]);
  });

  it('con la tolerancia en 0 se es estricto, después del piso', () => {
    const cero = { puntos: 0, porcentaje: 0 };

    expect(filas([salida(941), salida(939), salida(961)], cero)).toEqual(['igual', 'menos', 'mucho_mas']);
    expect(juzgar([salida(939)], cero).notas.join(' ')).not.toContain('no fijó');
  });

  it('con la tolerancia vacía juzga con la de fábrica y lo dice', () => {
    const vacia = { puntos: null, porcentaje: null };
    const reporte = juzgar([salida(930), leche(420, 100)], vacia);

    expect(reporte.filas.map((fila) => fila.semaforo)).toEqual(['un_poco_menos', 'un_poco_menos']);
    expect(reporte.notas).toContain('Su empresa no fijó cuánta diferencia acepta; aquí se usó 3 puntos y 10 %.');
    expect(juzgar([salida(930)], { puntos: null, porcentaje: 5 }).notas.join(' ')).toContain('se usó 3 puntos.');
    expect(juzgar([salida(930)]).notas.join(' ')).not.toContain('no fijó');
  });

  it('sin lo normal no se juzga y se dice por qué; si se perdió todo se dice', () => {
    const perdido = res({ pesos: null, productos: [] });
    const otraMedida = res({ normal: null, sinNormal: 'otra_medida' });
    const sinConversion = { ...leche(100, 20), principal: { nombre: 'Queso', unidad: 'Libra', salio: null } };
    const reporte = juzgar([res({ normal: null }), otraMedida, sinConversion, perdido]);

    expect(reporte.filas.map((fila) => [fila.semaforo, fila.sinJuicio ?? null])).toEqual([
      [null, 'sin_normal'],
      [null, 'otra_medida'],
      [null, 'sin_conversion'],
      ['perdido', null],
    ]);
  });
});

describe('lo que acompaña a cada lote', () => {
  it('dice lo dañado sin cambiar el cálculo', () => {
    const posta = { ...producto('Posta', 90), buena: libras(70), danada: libras(20) };
    const [fila] = juzgar([res({ productos: [posta] })]).filas;

    expect([fila!.danado, fila!.salio]).toEqual(['de eso, 20 libras dañadas', '90']);
  });

  it('las notas nombran los productos reales', () => {
    const hueso = { ...producto('Hueso', 10), clase: 'subproducto' as const };
    const notas = juzgar([res({ productos: [producto('Posta', 80), hueso] }), leche(100, 25)]).notas.join(' ');

    expect(notas).toContain('Cuenta todo lo que se pesó, también «Hueso».');
    expect(notas).toContain('Solo mide «Queso»; si sacó más de «Suero», es normal que rinda menos «Queso».');
  });
});
