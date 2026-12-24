/** Los hechos de cada empresa, en orden de fecha: lo del mes y lo que se paga del anterior. */
import { enOrdenDeFecha, type Hecho } from '../comunes.js';
import { aguinaldoDe, pagarAguinaldo } from './aguinaldo.js';
import { pagarElIgss } from './cuotas.js';
import { comprar, facturar } from './documentos.js';
import type { Libros } from './empresa.js';
import { enterarElIsr, pagarImpuestos } from './impuestos.js';
import { partidasDeA, partidasDeB } from './partidas.js';
import { habilDesde, pagosDeEnero, ultimoHabil, type MesDeLaOficina } from './plan.js';
import { planillaDelMes, type Personal } from './planilla.js';
import { cobrar, pagar } from './tesoreria.js';

type Hechos = Hecho<Libros>[];

/** Ventas y compras del mes; la de contado se cobra y se paga de una vez. */
function delMes({ empresa }: Libros, mes: MesDeLaOficina): Hechos {
  const venta = habilDesde(mes.mes, 15);
  const hechos: Hechos = [{ fecha: venta, hacer: (libros) => facturar(libros, venta) }];
  for (const compra of empresa.compras) {
    const fecha = habilDesde(mes.mes, compra.proveedor === 'arrendante' ? 2 : 10);
    hechos.push({ fecha, hacer: (libros) => comprar(libros, compra, fecha) });
  }
  if (!empresa.deContado) return hechos;
  const fecha = habilDesde(mes.mes, 18);
  return [
    ...hechos,
    { fecha, hacer: (libros) => cobrar(libros, 'Ventas de contado', fecha) },
    { fecha, hacer: (libros) => pagar(libros, { fecha, hasta: fecha }) },
  ];
}

/** Lo del mes anterior: cobros, proveedores e impuestos. */
function delAnterior(libros: Libros, anterior: MesDeLaOficina, mes: MesDeLaOficina): Hechos {
  const cobro = habilDesde(mes.mes, 5);
  const pago = habilDesde(mes.mes, 8);
  const impuestos: Hechos = [{ fecha: habilDesde(mes.mes, 12), hacer: (suyos) => pagarImpuestos(suyos, anterior) }];
  if (libros.empresa.deContado) return impuestos;
  return [
    { fecha: cobro, hacer: (suyos) => cobrar(suyos, 'Cobro a clientes', cobro) },
    { fecha: pago, hacer: (suyos) => pagar(suyos, { fecha: pago, hasta: anterior.hasta }) },
    ...impuestos,
  ];
}

interface Contexto {
  libros: Libros;
  mes: MesDeLaOficina;
}

const cierreDelMes = ({ libros, mes }: Contexto): Hechos => {
  if (!libros.empresa.llevaContabilidad) return [];
  const asentar = libros.empresa.clave === 'A' ? partidasDeA : partidasDeB;
  return [{ fecha: mes.hasta, hacer: (suyos) => asentar(suyos, mes) }];
};

/** La planilla de A y, si ya toca, el aguinaldo con la de noviembre. */
async function nomina(libros: Libros, personal: Personal, mes: MesDeLaOficina): Promise<void> {
  const originalId = await planillaDelMes(libros, personal, mes);
  const aguinaldo = aguinaldoDe(libros.plan);
  if (aguinaldo?.mes === mes.mes) await pagarAguinaldo(libros, { personal, originalId, aguinaldo });
}

function hechosDelMes(libros: Libros, mes: MesDeLaOficina, personal: Personal | null): Hechos {
  const anterior = libros.plan.meses[mes.posicion - 1];
  const hechos = [...delMes(libros, mes), ...cierreDelMes({ libros, mes })];
  if (anterior) hechos.push(...delAnterior(libros, anterior, mes));
  if (!personal) return hechos;
  hechos.push({ fecha: ultimoHabil(mes), hacer: (suyos) => nomina(suyos, personal, mes) });
  if (anterior) {
    const fecha = habilDesde(mes.mes, 19);
    hechos.push({ fecha, hacer: (suyos) => pagarElIgss(suyos, anterior.mes, fecha) });
  }
  return hechos;
}

/** Lo de diciembre que vence en enero y ya toca: ISR y retención desde el 14; IGSS desde el 19. */
function hechosDeEnero(libros: Libros): Hechos {
  if (libros.empresa.clave !== 'A') return [];
  const { impuestos, cuotas } = pagosDeEnero(libros.plan);
  const { mes } = libros.plan.meses[libros.plan.meses.length - 1]!;
  const hechos: Hechos = [];
  if (impuestos) hechos.push({ fecha: impuestos, hacer: (suyos) => enterarElIsr(suyos, mes, impuestos) });
  if (cuotas) hechos.push({ fecha: cuotas, hacer: (suyos) => pagarElIgss(suyos, mes, cuotas) });
  return hechos;
}

export async function cargarLosMeses(libros: Libros, personal: Personal | null): Promise<void> {
  const hechos = libros.plan.meses.flatMap((mes) => hechosDelMes(libros, mes, personal));
  for (const hecho of enOrdenDeFecha([...hechos, ...hechosDeEnero(libros)])) await hecho.hacer(libros);
}
