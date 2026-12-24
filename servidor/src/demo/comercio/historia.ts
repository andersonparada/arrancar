/** Los cuatro meses del comercio como una lista de hechos en orden de fecha: el kardex y los números lo piden. */
import { diaDeLaSemana, sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { enOrdenDeFecha, type Hecho as HechoDeDemo } from '../comunes.js';
import { depositarElEfectivo } from '../depositos.js';
import { pagarAlProveedor } from '../proveedores.js';
import { cobrarLoFiado } from './cobros.js';
import { comprarMercaderia, registrarGasto } from './compras.js';
import { EGRESOS_DEL_MES, FACTOR_DE_COMPRA } from './datos.js';
import { pagarEgreso } from './egresos.js';
import { diaNumero, habilHasta, ultimoDia, type MesDelComercio, type PlanDelComercio } from './plan.js';
import type { Tienda } from './tienda.js';
import { facturarServicios, vender } from './ventas.js';
import { ventasDelMes } from './ventas-del-mes.js';

type Hecho = HechoDeDemo<Tienda>;

/** El pago a un proveedor de la ferretería. */
const pagar = (t: Tienda, proveedorId: string, { fecha, hasta }: { fecha: string; hasta: string }) =>
  pagarAlProveedor(t.actores.dueno, { proveedorId, cuentaBancariaId: t.cuentaBancariaId, fecha, hasta });

const DIA_DEL_AGUINALDO = 14;
const DIA_DE_LAS_CUOTAS = 19;

/** Lo del mes anterior se paga al proveedor y se cobra a los clientes. */
function loDelMesAnterior(mes: MesDelComercio): Hecho[] {
  const antesDe = `${mes.mes}-01`;
  const hasta = sumarDias(antesDe, -1);
  const pago = diaNumero(mes, 3);
  const cobro = diaNumero(mes, 6);
  return [
    { fecha: pago, hacer: (t) => pagar(t, t.terceros.proveedores.mercaderia.id, { fecha: pago, hasta }) },
    { fecha: cobro, hacer: (t) => cobrarLoFiado(t, { fecha: cobro, antesDe }) },
  ];
}

/** La factura y, unos días después, su pago. */
function gasto(mes: MesDelComercio, clase: 'alquiler' | 'luz', dia: number): Hecho[] {
  const fecha = diaNumero(mes, dia);
  const pago = diaNumero(mes, dia + 3);
  const monto = EGRESOS_DEL_MES[clase];
  return [
    { fecha, hacer: (t) => registrarGasto(t, { fecha, clase, monto }) },
    {
      fecha: pago,
      hacer: (t) => {
        const { arrendante, electrica } = t.terceros.proveedores;
        const proveedor = clase === 'alquiler' ? arrendante : electrica;
        return pagar(t, proveedor.id, { fecha: pago, hasta: pago });
      },
    },
  ];
}

function comprasYGastos(mes: MesDelComercio): Hecho[] {
  const fecha = diaNumero(mes, 1);
  const factor = FACTOR_DE_COMPRA[mes.posicion]!;
  return [
    { fecha, hacer: (t) => comprarMercaderia(t, { fecha, factor }) },
    ...gasto(mes, 'alquiler', 0),
    ...gasto(mes, 'luz', 8),
  ];
}

function egresos(mes: MesDelComercio): Hecho[] {
  const nota = (fecha: string, clase: 'sueldos' | 'cuotas' | 'aguinaldo'): Hecho => ({
    fecha,
    hacer: (t) => pagarEgreso(t, { fecha, clase }),
  });
  const aguinaldo = mes.posicion === 3 ? [nota(habilHasta(mes, DIA_DEL_AGUINALDO), 'aguinaldo')] : [];
  return [nota(habilHasta(mes, DIA_DE_LAS_CUOTAS), 'cuotas'), ...aguinaldo, nota(ultimoDia(mes), 'sueldos')];
}

/** El lunes de la semana de la fecha. */
const semanaDe = (fecha: string): string => sumarDias(fecha, -((diaDeLaSemana(fecha) + 6) % 7));

/**
 * El efectivo se deposita el último día que se abre de cada semana. El del último día de todo queda guardado: esa
 * semana se deposita el día anterior.
 */
export function diasDeDeposito({ meses }: PlanDelComercio): string[] {
  const dias = meses.flatMap((mes) => mes.dias).slice(0, -1);
  return dias.filter((fecha, i) => i === dias.length - 1 || semanaDe(fecha) !== semanaDe(dias[i + 1]!));
}

function hechosDelMes(mes: MesDelComercio): Hecho[] {
  const servicios = diaNumero(mes, 4);
  return [
    ...comprasYGastos(mes),
    ...loDelMesAnterior(mes),
    { fecha: servicios, hacer: (t) => facturarServicios(t, servicios) },
    ...ventasDelMes(mes).map((venta) => ({ fecha: venta.fecha, hacer: (t: Tienda) => vender(t, venta) })),
    ...egresos(mes),
  ];
}

/** Todos los hechos, del primero al último; los de un mismo día, en el orden en que se declaran. */
export function historiaDelComercio(plan: PlanDelComercio): Hecho[] {
  const { cuotasDeEnero } = plan;
  const hechos = [
    ...plan.meses.flatMap(hechosDelMes),
    ...diasDeDeposito(plan).map((fecha) => ({
      fecha,
      hacer: (t: Tienda) => depositarElEfectivo(t.actores.dueno, { cuentaBancariaId: t.cuentaBancariaId, fecha }),
    })),
    ...(cuotasDeEnero
      ? [{ fecha: cuotasDeEnero, hacer: (t: Tienda) => pagarEgreso(t, { fecha: cuotasDeEnero, clase: 'cuotas' }) }]
      : []),
  ];
  return enOrdenDeFecha(hechos);
}
