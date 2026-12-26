import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { armarVista } from './armar-vista';
import { directos } from './vistas-de-reporte.soporte';

const celdas = (vista: ReturnType<typeof armarVista>, titulo: string) =>
  vista.secciones.find((s) => s.titulo === titulo)!.tabla.secciones[0]!.filas.map((f) => f.celdas);

describe('vistas de los reportes', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('dice en palabras las claves, el sí y no, y separa dinero de cuentas', () => {
    const vista = armarVista('movimientos-de-caja', {
      titulo: 'Movimientos de caja',
      desde: '2026-12-01',
      hasta: '2026-12-23',
      filtros: 'Caja: Uno',
      parcial: true,
      notas: ['n'],
      totales: [
        { clave: 'a', etiqueta: 'Movimientos', valor: '1200' },
        { clave: 'b', etiqueta: 'Total', valor: '1200.50' },
      ],
      secciones: [
        {
          clave: 'detalle',
          titulo: 'Detalle',
          columnas: [
            { clave: 'tipo', titulo: 'Tipo', tipo: 'texto' },
            { clave: 'x', titulo: 'X', tipo: 'siNo' },
            { clave: 'monto', titulo: 'Monto', tipo: 'decimal' },
          ],
          filas: [{ tipo: 'gasto', x: false, monto: '3.00' }],
        },
      ],
    });
    expect(celdas(vista, 'Detalle')).toEqual([{ tipo: 'Gasto', x: 'No', monto: '3.00' }]);
    expect(vista.secciones[0]!.tabla.columnas.map((c) => c.tipo)).toEqual(['texto', 'texto', 'dinero']);
    expect(vista.totales[0]!.valor).toBe('1,200');
    expect(vista.totales[1]!.valor).toContain('1,200.50');
    expect(vista.parcial).toBe(true);
    expect(vista.lineas[1]).toBe('Caja: Uno');
  });

  it('«Cobrado sin caja ni banco» dice el tope vigente y quién lo cambió', () => {
    const lineas = armarVista('cobrado-sin-caja-ni-banco', directos).lineas.join('\n');

    expect(lineas).toContain('Tope para cobrar sin otra persona');
    expect(lineas).toContain('Dora');
    expect(lineas).toContain('motivo: Temporada de venta; autorizó Elena.');
  });

  it('«Cobrado sin caja ni banco» trae el cuadre, lo que hay que revisar y quién autorizó', () => {
    const vista = armarVista('cobrado-sin-caja-ni-banco', directos);
    expect(vista.secciones.map((s) => s.titulo)).toEqual([
      'Dinero guardado',
      'Cuadre de los recibos',
      'Para revisar',
      'Cobrado por medio',
      'Formal y de control',
      'Lo que salió al depositar',
      'Ventas de contado anuladas',
      '«No se cobró» por persona',
      'Cobros del período',
      'Rechazados de períodos anteriores',
      'Devoluciones',
      'Ventas de contado sin caja',
    ]);
    expect(celdas(vista, 'Cobros del período')[0]).toMatchObject({ vendio: 'Caro, Dani', clase: 'Control' });
    expect(celdas(vista, 'Cobros del período')[0]!.autorizo).toBe('Elena (autoaprobado)');
    expect(celdas(vista, 'Para revisar')).toContainEqual({
      concepto: 'Cobros autoaprobados',
      cantidad: '1',
      total: '10.00',
    });
    expect(celdas(vista, 'Ventas de contado sin caja')[0]).toMatchObject({
      devueltoA: 'La señora Ana',
      referencia: 'D-7',
    });
    const [rechazado] = celdas(vista, 'Rechazados de períodos anteriores');
    expect(rechazado!.baja).toContain('Sin fondos (lo registró Berta)');
    expect(celdas(vista, 'Cuadre de los recibos')).toContainEqual({
      concepto: '− Rechazado de recibos anteriores',
      monto: '500.00',
    });
    const [devolucion] = celdas(vista, 'Devoluciones');
    expect(devolucion!.autorizo).toBe('Beto (autoaprobada)');
    expect(devolucion!.autorizante).toContain('lo dio de alta Caro');
    expect(devolucion!.autorizante).toContain('le puso la contraseña');
    expect(vista.parcial).toBe(true);
    expect(vista.avisos[0]).toBe('Aviso del servidor');
    expect(celdas(vista, 'Ventas de contado anuladas')[0]).toMatchObject({
      devueltoCon: 'No se cobró',
      autorizo: 'Caro (autoaprobada)',
    });
    expect(celdas(vista, '«No se cobró» por persona')[0]).toMatchObject({ papel: 'Autoaprobó' });
  });

  it('el efectivo sin depositar resume por antigüedad y suma lo de más de 7 días', () => {
    const vacio = { cantidad: 0, total: '0.00' };
    const vista = armarVista('efectivo-sin-depositar', {
      hoy: '2026-12-23',
      recibos: [
        {
          numeroImpreso: 'R1',
          fecha: '2026-12-01',
          clienteNombre: 'Ana',
          registradoPor: null,
          monto: '0.10',
          dias: 22,
          tramo: 'de_8_a_30_dias',
        },
        {
          numeroImpreso: 'R2',
          fecha: '2026-12-01',
          clienteNombre: 'Ana',
          registradoPor: null,
          monto: '0.20',
          dias: 22,
          tramo: 'de_8_a_30_dias',
        },
      ],
      total: '0.30',
      porTramo: {
        hasta_2_dias: vacio,
        de_3_a_7_dias: vacio,
        de_8_a_30_dias: { cantidad: 2, total: '0.30' },
        mas_de_30_dias: vacio,
      },
    });
    expect(vista.totales[2]!.valor).toContain('0.30');
    expect(celdas(vista, 'Por antigüedad')).toHaveLength(4);
  });
});
