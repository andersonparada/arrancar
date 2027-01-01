import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { TITULOS_DE_MEDIDA } from '../presupuestos/medidas';
import { aCentavos, sumar } from '../presupuestos/montos';
import type { ContraReal, FilaDelReporte, RealSinRubro, SeccionDelReporte } from '../../servicios/contra-real.api';
import type { MedidaDeRubro } from '../../servicios/rubros.api';
import { avance, conMovimiento, type Avance, type MesDeAvance } from './avance';
import { notaDePedido, notasDeFila, notasDelMes, notasDeSeccion, notasDeSinRubro } from './notas-de-como-va';
import { PALABRAS, TEXTOS_DE_MOTIVO } from './textos-de-como-va';

/** `todo` el presupuesto, o un mes (`AAAA-MM-01`). */
export type Periodo = 'todo' | (string & {});

export interface SeccionDeComoVa {
  mide: MedidaDeRubro;
  titulo: string;
  /** El total de la sección; `null` si nada de ella se compara. */
  resumen: Avance | null;
  rubros: Avance[];
}

interface Cifras {
  presupuestado: string;
  real: string | null;
  queda: string | null;
}

const restar = (de: string, ...montos: string[]) => sumar([de, ...montos.map((monto) => String(-Number(monto)))]);

/** Lo pedido solo viaja con Órdenes de compra. */
const conPedido = (pedido: string | undefined) => (pedido === undefined ? {} : { pedido });

const mesesDe = ({ porMes }: FilaDelReporte | RealSinRubro): MesDeAvance[] =>
  porMes.map((m) => ({ mes: m.mes, presupuestado: m.presupuesto, real: m.real ?? '0.00', ...conPedido(m.pedido) }));

/** Lo que queda de un mes, restando también lo pedido. */
const quedaDelMes = (presupuestado: string, real: string, pedido: string | undefined) =>
  restar(presupuestado, real, pedido ?? '0');

/** Lo de una fila en el período pedido. Los ajustes y lo que no está contabilizado solo cuentan en «todo». */
function cifrasDe(fila: FilaDelReporte, periodo: Periodo): Cifras {
  if (periodo === 'todo') return { presupuestado: fila.vigente, real: fila.real, queda: fila.disponible };
  const mes = fila.porMes.find((m) => m.mes === periodo);
  const presupuestado = mes?.presupuesto ?? '0.00';
  const real = mes?.real ?? null;
  return { presupuestado, real, queda: real === null ? null : quedaDelMes(presupuestado, real, mes?.pedido) };
}

const vacias = ({ presupuestado, real }: Cifras) => !aCentavos(presupuestado) && !aCentavos(real ?? '0');

/** Lo pedido de esas filas en el período. */
const pedidoDe = (filas: (FilaDelReporte | RealSinRubro)[], periodo: Periodo): string =>
  sumar(filas.map((f) => (periodo === 'todo' ? f.pedido : f.porMes.find((m) => m.mes === periodo)?.pedido) ?? '0'));

const notasDeUnMes = (filas: (FilaDelReporte | RealSinRubro)[], periodo: Periodo, comparado = true) => [
  ...notasDelMes(filas),
  ...notaDePedido(pedidoDe(filas, periodo), comparado),
];

function avanceDeRubro(fila: FilaDelReporte, mide: MedidaDeRubro, periodo: Periodo): Avance[] {
  const cifras = cifrasDe(fila, periodo);
  if (periodo !== 'todo' && vacias(cifras) && !aCentavos(pedidoDe([fila], periodo))) return [];
  const motivo = fila.motivoSinComparar ? [TEXTOS_DE_MOTIVO[fila.motivoSinComparar]] : [];
  const notas = [
    ...motivo,
    ...(periodo === 'todo' ? notasDeFila(fila, PALABRAS[mide]) : notasDeUnMes([fila], periodo, fila.real !== null)),
  ];
  const meses = fila.real === null ? [] : conMovimiento(mesesDe(fila));
  return [
    avance({
      ...{ clave: fila.rubroId, nombre: fila.nombre, palabras: PALABRAS[mide], notas },
      ...{ meses: periodo === 'todo' ? meses : [] },
      ...cifras,
    }),
  ];
}

function sumaPorMes(filas: (FilaDelReporte | RealSinRubro)[]): MesDeAvance[] {
  const meses = filas.flatMap(mesesDe);
  return [...new Set(meses.map((m) => m.mes))].sort().map((mes) => {
    const delMes = meses.filter((m) => m.mes === mes);
    const pedidos = delMes.flatMap((m) => m.pedido ?? []);
    return {
      mes,
      presupuestado: sumar(delMes.map((m) => m.presupuestado)),
      real: sumar(delMes.map((m) => m.real)),
      ...conPedido(pedidos.length ? sumar(pedidos) : undefined),
    };
  });
}

function cifrasDeUnMes(filas: (FilaDelReporte | RealSinRubro)[], periodo: Periodo): Cifras {
  const mes = sumaPorMes(filas).find((m) => m.mes === periodo);
  const [presupuestado, real] = [mes?.presupuestado ?? '0.00', mes?.real ?? '0.00'];
  return { presupuestado, real, queda: quedaDelMes(presupuestado, real, mes?.pedido) };
}

function cifrasDeSeccion(comparables: FilaDelReporte[], sinRubro: RealSinRubro | null, periodo: Periodo): Cifras {
  const todas = [...comparables, ...(sinRubro ? [sinRubro] : [])];
  if (periodo !== 'todo') return cifrasDeUnMes(todas, periodo);
  const presupuestado = sumar(comparables.map((f) => f.vigente));
  const real = sumar(todas.map((f) => f.real ?? '0'));
  const porRestar = [...todas.map((f) => f.facturadoSinContabilizar), pedidoDe(todas, periodo)];
  return { presupuestado, real, queda: restar(presupuestado, real, ...porRestar) };
}

function resumenDe(seccion: SeccionDelReporte, reporte: ContraReal, periodo: Periodo): Avance | null {
  const { mide, rubros, sinRubro } = seccion;
  const comparables = rubros.filter((f) => f.motivoSinComparar === null);
  const filas = [...comparables, ...(sinRubro ? [sinRubro] : [])];
  if (!filas.length) return null;
  const cifras = cifrasDeSeccion(comparables, sinRubro, periodo);
  if (periodo !== 'todo' && vacias(cifras) && !aCentavos(pedidoDe(filas, periodo))) return null;
  const todo = periodo === 'todo';
  return avance({
    ...{ clave: mide, nombre: TITULOS_DE_MEDIDA[mide], palabras: PALABRAS[mide] },
    notas: todo ? notasDeSeccion(seccion, reporte.notasDeComprasAnteriores) : notasDeUnMes(filas, periodo),
    meses: todo ? conMovimiento(sumaPorMes(filas)) : [],
    ...cifras,
  });
}

const realSinRubro = ({ real, porMes }: RealSinRubro, periodo: Periodo): string =>
  (periodo === 'todo' ? real : porMes.find((m) => m.mes === periodo)?.real) ?? '0.00';

const notasSinRubro = (fila: RealSinRubro, mide: MedidaDeRubro, periodo: Periodo) => [
  'No está en ningún rubro, así que no tiene presupuesto.',
  ...(periodo === 'todo' ? notasDeSinRubro(fila, PALABRAS[mide]) : notasDeUnMes([fila], periodo)),
  ...(fila.detalleOculto ? ['No tiene permiso para ver de dónde sale.'] : []),
];

/** Lo que está en la sección y en ningún rubro, como una tarjeta más, con de dónde sale. */
function avanceSinRubro({ mide, sinRubro }: SeccionDelReporte, periodo: Periodo): Avance[] {
  if (!sinRubro) return [];
  const real = realSinRubro(sinRubro, periodo);
  if (periodo !== 'todo' && !aCentavos(real) && !aCentavos(pedidoDe([sinRubro], periodo))) return [];
  const tarjeta = avance({
    ...{ clave: `${mide}-sin-rubro`, nombre: 'Sin rubro', palabras: PALABRAS[mide] },
    ...{ presupuestado: '0.00', real: null, queda: null },
    notas: notasSinRubro(sinRubro, mide, periodo),
    detalle: periodo === 'todo' ? sinRubro.detalle : [],
  });
  return [{ ...tarjeta, frase: `${PALABRAS[mide].hecho} ${formatearMonto(real)}` }];
}

/** Las secciones de la pantalla; nunca se suman entre sí. Las que no tienen nada en el período no salen. */
export function seccionesDeComoVa(reporte: ContraReal, periodo: Periodo): SeccionDeComoVa[] {
  return reporte.secciones
    .map((seccion) => ({
      mide: seccion.mide,
      titulo: TITULOS_DE_MEDIDA[seccion.mide],
      resumen: resumenDe(seccion, reporte, periodo),
      rubros: [
        ...seccion.rubros.flatMap((fila) => avanceDeRubro(fila, seccion.mide, periodo)),
        ...avanceSinRubro(seccion, periodo),
      ],
    }))
    .filter(({ resumen, rubros }) => resumen !== null || rubros.length > 0);
}
