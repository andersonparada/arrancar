/** Las cuatro semanas como una lista de hechos en orden de fecha: el kardex y los números lo piden. */
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { enOrdenDeFecha, type Hecho as HechoDeDemo } from '../comunes.js';
import { depositarElEfectivo } from '../depositos.js';
import { pagarAlProveedor } from '../proveedores.js';
import { diasDeDeposito, iniciosDeSemana, ventasDeLaQueseria } from './dinero.js';
import { anotarTina, cobrarLoFiado, comprarInsumos, comprarLeche, vender } from './hechos.js';
import { semanaDe, type PlanDeLaQueseria } from './plan.js';
import type { Queseria } from './quien.js';

type Hecho = HechoDeDemo<Queseria>;

const pagar = (q: Queseria, proveedorId: string, { fecha, hasta }: { fecha: string; hasta: string }) =>
  pagarAlProveedor(q.actores.duena, { proveedorId, cuentaBancariaId: q.cuentaBancariaId, fecha, hasta });

/** Al empezar la semana: los insumos, la leche de antes (desde la segunda) y el cobro de lo fiado. */
function alEmpezarLaSemana(fecha: string, i: number): Hecho[] {
  const antesDe = semanaDe(fecha);
  const insumos: Hecho = {
    fecha,
    hacer: async (q) => {
      await comprarInsumos(q, fecha);
      await pagar(q, q.proveedores.insumos.id, { fecha, hasta: fecha });
    },
  };
  if (i === 0) return [insumos];
  return [
    insumos,
    { fecha, hacer: (q) => pagar(q, q.proveedores.leche.id, { fecha, hasta: sumarDias(antesDe, -1) }) },
    { fecha, hacer: (q) => cobrarLoFiado(q, { fecha, antesDe }) },
  ];
}

/** Todos los hechos, del primero al último; los de un mismo día, en el orden en que se declaran. */
export function historiaDeLaQueseria(plan: PlanDeLaQueseria): Hecho[] {
  const tinas = plan.tinas.flatMap((tina): Hecho[] => [
    { fecha: tina.fecha, hacer: (q) => comprarLeche(q, tina.fecha) },
    { fecha: tina.fecha, hacer: (q) => anotarTina(q, tina) },
  ]);
  const ventas = ventasDeLaQueseria(plan).map((venta): Hecho => ({
    fecha: venta.fecha,
    hacer: (q) => vender(q, venta),
  }));
  const depositos = diasDeDeposito(plan).map((fecha): Hecho => ({
    fecha,
    hacer: (q) => depositarElEfectivo(q.actores.duena, { cuentaBancariaId: q.cuentaBancariaId, fecha }),
  }));
  return enOrdenDeFecha([...tinas, ...iniciosDeSemana(plan).flatMap(alEmpezarLaSemana), ...ventas, ...depositos]);
}
