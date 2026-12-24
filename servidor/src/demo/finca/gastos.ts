/** Las compras de insumos y los servicios de cada siembra, con su pago, y los de cada mes de la papaya y el riego. */
import type { Hecho as HechoDeDemo } from '../comunes.js';
import { comprarInsumos, comprarServicio, pagar, type CompraDeInsumos, type Servicio } from './compras.js';
import {
  COSTALES,
  INSUMOS_DE_M1,
  INSUMOS_DE_PAPAYA,
  INSUMOS_DE_TABACO,
  INSUMOS_DE_TABACO_PAGADOS,
  INSUMOS_DEL_SEMILLERO,
  SERVICIOS,
  type Lote,
  type Renglon,
} from './datos.js';
import type { Finca, Proveedor } from './finca.js';
import { aplicarInsumos } from './labores.js';
import type { PlanDeLaFinca } from './plan.js';

type Hecho = HechoDeDemo<Finca>;

interface Insumos {
  /** Fecha de referencia. */
  fecha: string;
  numero: string;
  lote: Lote;
  rubro: string;
  renglones: readonly Renglon[];
  proveedor?: keyof Finca['proveedores'];
}

/** Se compran, entran a la bodega, se aplican a su siembra y se pagan el mismo día. */
function insumos(plan: PlanDeLaFinca, datos: Insumos): Hecho {
  const fecha = plan.diaDe(datos.fecha);
  const { numero, lote, rubro, renglones } = datos;
  return {
    fecha,
    hacer: async (finca) => {
      const proveedor = finca.proveedores[datos.proveedor ?? 'agroservicio'];
      const compra: CompraDeInsumos = { proveedor, fecha, numero, renglones };
      await comprarInsumos(finca, compra);
      await aplicarInsumos(finca, { fecha, lote, rubro, renglones });
      await pagar(finca, { proveedor, fecha });
    },
  };
}

type DatosDeServicio = Omit<Servicio, 'proveedor' | 'fecha'> & { fecha: string; de: keyof Finca['proveedores'] };

function servicio(plan: PlanDeLaFinca, { de, ...datos }: DatosDeServicio): Hecho {
  const fecha = plan.diaDe(datos.fecha);
  return {
    fecha,
    hacer: async (finca) => {
      const proveedor: Proveedor = finca.proveedores[de];
      await comprarServicio(finca, { ...datos, proveedor, fecha });
      await pagar(finca, { proveedor, fecha });
    },
  };
}

const MESES_DE_PAPAYA = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];

/** Insumos de papaya cada mes; el riego, que desde noviembre lleva también el tabaco. */
function deCadaMes(plan: PlanDeLaFinca): Hecho[] {
  return MESES_DE_PAPAYA.flatMap((mes) => {
    const conTabaco = mes >= '2026-11';
    const reparto: Servicio['reparto'] = conTabaco
      ? [
          ['P-1', SERVICIOS.riegoConTabaco / 2],
          ['T-1', SERVICIOS.riegoConTabaco / 2],
        ]
      : [['P-1', SERVICIOS.riegoMensual]];
    const datos = { fecha: `${mes}-05`, numero: `P-${mes}`, lote: 'P-1' as const, rubro: 'Fertilización' };
    const riego = { fecha: `${mes}-18`, numero: `R-${mes}`, descripcion: 'Riego del mes', rubro: 'Riego' };
    return [
      insumos(plan, { ...datos, renglones: INSUMOS_DE_PAPAYA }),
      servicio(plan, { ...riego, reparto, de: 'regante' }),
    ];
  });
}

type DeMaquina = Pick<DatosDeServicio, 'fecha' | 'numero' | 'descripcion' | 'rubro'> & { monto: number };

const maquina = (plan: PlanDeLaFinca, { monto, ...datos }: DeMaquina): Hecho =>
  servicio(plan, { ...datos, reparto: [['M-1', monto]], de: 'maquinaria' });

const DE_MAQUINA_PARA_M1: readonly DeMaquina[] = [
  {
    fecha: '2026-06-10',
    numero: 'MQ-1',
    rubro: 'Preparación de tierra',
    monto: SERVICIOS.mecanizacionM1,
    descripcion: 'Preparación de tierra de M-1',
  },
  {
    fecha: '2026-07-10',
    numero: 'MQ-2',
    rubro: 'Riego',
    monto: SERVICIOS.riegoDeM1,
    descripcion: 'Riego de auxilio de M-1',
  },
  {
    fecha: '2026-11-05',
    numero: 'MQ-4',
    rubro: 'Cosecha',
    monto: SERVICIOS.desgrane,
    descripcion: 'Desgrane con máquina de M-1',
  },
];

function deM1(plan: PlanDeLaFinca): Hecho[] {
  const maiz = { lote: 'M-1' as const };
  return [
    insumos(plan, { ...maiz, fecha: '2026-06-08', numero: 'M1-1', rubro: 'Siembra', renglones: INSUMOS_DE_M1 }),
    insumos(plan, { ...maiz, fecha: '2026-10-26', numero: 'M1-2', rubro: 'Cosecha', renglones: COSTALES }),
    ...DE_MAQUINA_PARA_M1.map((datos) => maquina(plan, datos)),
  ];
}

/** El abono del tabaco se paga en parte: el resto queda por pagar. */
function abonoDeT1(plan: PlanDeLaFinca): Hecho[] {
  const fecha = plan.diaDe('2026-11-04');
  const pago = plan.diaDe('2026-11-10');
  const abono: Hecho = {
    fecha,
    hacer: async (finca) => {
      const proveedor = finca.proveedores.tabacalero;
      await comprarInsumos(finca, { proveedor, fecha, numero: 'T1-2', renglones: INSUMOS_DE_TABACO });
      await aplicarInsumos(finca, { fecha, lote: 'T-1', rubro: 'Fertilización', renglones: INSUMOS_DE_TABACO });
    },
  };
  const parte: Hecho = {
    fecha: pago,
    hacer: (finca) =>
      pagar(finca, { proveedor: finca.proveedores.tabacalero, fecha: pago, monto: INSUMOS_DE_TABACO_PAGADOS }),
  };
  return [abono, parte];
}

function deT1(plan: PlanDeLaFinca): Hecho[] {
  const semillero = { fecha: '2026-09-14', numero: 'T1-1', lote: 'T-1' as const, rubro: 'Siembra' };
  const tierra = { fecha: '2026-10-09', numero: 'MQ-3', descripcion: 'Preparación de tierra de T-1' };
  const reparto: Servicio['reparto'] = [['T-1', SERVICIOS.mecanizacionT1]];
  return [
    insumos(plan, { ...semillero, renglones: INSUMOS_DEL_SEMILLERO }),
    servicio(plan, { ...tierra, rubro: 'Preparación de tierra', reparto, de: 'maquinaria' }),
    ...abonoDeT1(plan),
  ];
}

export const hechosDeGastos = (plan: PlanDeLaFinca): Hecho[] =>
  [...deM1(plan), ...deT1(plan), ...deCadaMes(plan)].filter((hecho) => hecho.fecha <= plan.dia);
