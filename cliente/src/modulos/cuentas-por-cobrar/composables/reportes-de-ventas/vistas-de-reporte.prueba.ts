import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { armarVista } from './armar-vista';

const celdas = (vista: ReturnType<typeof armarVista>, titulo: string) =>
  vista.secciones.find((s) => s.titulo === titulo)!.tabla.secciones[0]!.filas.map((f) => f.celdas);

const cero = { cantidad: 0, total: '0.00' };

const directos = {
  desde: '2026-12-01',
  hasta: '2026-12-23',
  cobros: [
    {
      numeroImpreso: 'R-1',
      fecha: '2026-12-01',
      clienteNombre: 'Ana',
      medio: 'efectivo',
      monto: '10.00',
      registradoPor: 'Beto',
      vendedores: ['Caro', 'Dani'],
      clases: ['control' as const],
      anulacion: null,
      rechazo: null,
      rechazadoPor: null,
    },
  ],
  anuladosDePeriodosAnteriores: [],
  rechazadosDePeriodosAnteriores: [
    {
      numeroImpreso: 'R-0',
      fecha: '2026-11-20',
      clienteNombre: 'Ana',
      medio: 'cheque',
      monto: '500.00',
      registradoPor: 'Beto',
      vendedores: [],
      clases: [],
      anulacion: null,
      rechazo: { fecha: '2026-12-05', motivo: 'Sin fondos' },
      rechazadoPor: 'Berta',
    },
  ],
  juntosSobreElTope: [],
  topeDirecto: {
    monto: '500.00',
    ultimoCambio: {
      fecha: '2026-12-10T15:00:00.000Z',
      cambiadoPor: 'Dora',
      de: '100.00',
      a: '500.00',
      motivo: 'Temporada de venta',
      autorizadoPor: 'Elena',
      autoaprobado: false,
    },
  },
  totalesPorClase: {
    formal: { cobros: '0.00', contadoSinCaja: '0.00' },
    control: { cobros: '10.00', contadoSinCaja: '3.00' },
  },
  totalesPorMedio: { efectivo: '10.00' },
  efectivoYChequesDelPeriodo: '10.00',
  devoluciones: [
    {
      fecha: '2026-12-02',
      numero: 3,
      anioDeNumero: 2026,
      clienteNombre: 'Ana',
      recibo: 'R-1',
      fechaDelRecibo: '2026-12-01',
      medio: 'efectivo',
      referencia: null,
      motivo: 'sobró',
      monto: '5.00',
      cobradoPor: 'Beto',
      recibidoPor: 'Ana',
      clases: ['formal' as const],
      registradoPor: 'Beto',
      autorizadoPor: 'Beto',
      autoaprobada: true,
      delDueno: false,
      hojaArchivada: false,
      autorizador: { usuarioDesde: '2026-01-05', dadoDeAltaPor: 'Caro', contrasenaPuestaPorOtro: true },
      fechaDeAnulacion: null,
    },
  ],
  totalDevueltoEnEfectivo: '5.00',
  totalDevueltoPorOtrosMedios: '0.00',
  devueltoSinReciboPorDepositar: '0.00',
  cuadre: {
    saldoAnterior: '0.00',
    cobrado: '10.00',
    anuladoDeRecibosAnteriores: '0.00',
    rechazadoDeRecibosAnteriores: '500.00',
    devueltoEnEfectivo: '5.00',
    devolucionesAnterioresAnuladas: '0.00',
    depositado: '0.00',
    depositosAnterioresAnulados: '0.00',
    diferenciaPorRevisar: '0.00',
    valoresPorDepositar: '5.00',
  },
  valoresPorDepositar: '5.00',
  dineroGuardado: {
    saldoAnterior: { efectivo: '0.00', cheques: '0.00' },
    movimientos: [],
    saldoFinal: { efectivo: '5.00', cheques: '0.00' },
  },
  depositosPorRevisar: [],
  contadoSinCaja: {
    ventas: [
      {
        fecha: '2026-12-03',
        numero: 'CV-000001',
        cliente: 'Ana',
        vendedor: 'Caro',
        medio: 'Efectivo',
        clase: 'control' as const,
        monto: '3.00',
        fechaDeAnulacion: '2026-12-04',
        recibioLaDevolucion: 'La señora Ana',
        referenciaDeDevolucion: 'D-7',
      },
    ],
    total: '3.00',
    anulado: '3.00',
    neto: '0.00',
    parcial: true,
  },
  control: {
    devolucionesAutoaprobadas: { cantidad: 1, total: '5.00' },
    devolucionesAnuladas: cero,
    recibosAnuladosSinOtraPersona: cero,
    faltantesAlDepositar: cero,
    sobrantesAlDepositar: cero,
    devolucionesDelDueno: cero,
    sinHojaDelDueno: cero,
    sinHojaDeLosDemas: cero,
  },
  avisos: ['Aviso del servidor'],
};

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
      'Cobros del período',
      'Rechazados de períodos anteriores',
      'Devoluciones',
      'Ventas de contado sin caja',
    ]);
    expect(celdas(vista, 'Cobros del período')[0]).toMatchObject({ vendio: 'Caro, Dani', clase: 'Control' });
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
