/** Cifras inventadas para armar los minutos sin base de datos. */
import { cortadores, type Propuesta } from './cuadrilla.js';
import type { CifrasDeLaHoja } from './comercio-cifras.js';
import type { CifrasDeLaFinca } from './finca-minutos.js';
import type { CifrasDeLaOficina } from './oficina-minutos.js';

const propuesta: Propuesta = {
  personas: 12,
  tarjetas: [
    { labor: 'Capado', lote: 'T-1', porHora: false, personas: [...cortadores(), ...Array<string>(7).fill('Otro')] },
    { labor: 'Riego', lote: 'T-1', porHora: true, personas: ['Quien riega'] },
  ],
};

export const CIFRAS_DE_EJEMPLO_DE_LA_FINCA: CifrasDeLaFinca = {
  cuadrilla: propuesta,
  m1: { quintales: 440, costo: 100, venta: 200, ganancia: 100 },
  t1: {
    pendiente: { salarial: 746_667, bonificacion: 48_611 },
    ...{ registrado: 14_957_078, estimado: 1_103_054, total: 16_060_132 },
  },
  nomina: {
    ...{ jornaleros: 12, jornal: 12_800, semanaConAsueto: '2026-12-07' },
    semana: { numero: 9, anio: 2026, desde: '2026-12-14', hasta: '2026-12-20', neto: 1_101_366 },
  },
  dinero: { porCobrar: 0, guardado: 0, banco: 0, porPagar: 0, ventaEnVivo: { cajas: 90, monto: 495_000 } },
};

export const CIFRAS_DE_EJEMPLO_DEL_COMERCIO: CifrasDeLaHoja = {
  ...{ deudores: [], porCobrar: 0, porPagar: 0, banco: 0, guardado: 0, existencia: null, nitDelProveedor: '1' },
  productos: [{ producto: 'Cemento (saco)', margen: '1.00' }],
};

const cierre = { banco: 3_300_000, resultado: 1_200_000, patrimonio: 3_700_000, patrimonioHoy: 3_700_000 };

export const CIFRAS_DE_EJEMPLO_DE_LA_OFICINA: CifrasDeLaOficina = {
  ...{ mes: '2026-12', inicio: '2026-09-01', inicioDeB: '2026-09-01', corte: '2026-12-31', dia: '2027-01-04' },
  ...{ a: cierre, b: cierre, bancoDeC: 3_310_000, impuestos: { iva: 0, retenciones: 0, isr: 0 } },
  revision: {
    ...{ planilla: 1_020_734, numeroDePlanilla: '4-2026', diferencias: 0, comparadas: [], dteSinRegistrar: 3 },
    ...{ arrendante: 'Quien alquila', firmantes: { representante: null, contador: null } },
  },
  ventas: {
    automaticas: 2,
    mayor: {
      cliente: 'Hotel de ejemplo',
      lineas: [
        { cuenta: 'Clientes', lado: 'debe', monto: 2_800_000 },
        { cuenta: 'Ventas', lado: 'haber', monto: 2_500_000 },
        { cuenta: 'IVA débito fiscal', lado: 'haber', monto: 300_000 },
      ],
    },
    aMano: ['Liquidación del IVA de 2026-12', 'ISR de 2026-12'],
    clientes: [
      { nombre: 'Hotel de ejemplo', debe: 2_800_000 },
      { nombre: 'Condominio de ejemplo', debe: 1_680_000 },
    ],
    saldo: 4_480_000,
  },
};
