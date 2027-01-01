/** Las cuatro semanas como una lista de hechos en orden de fecha: el kardex, los conteos y los números lo piden. */
import { cobrarLoFiado } from '../cobrar-lo-fiado.js';
import { enOrdenDeFecha, type Hecho as HechoDeDemo } from '../comunes.js';
import { depositarElEfectivo } from '../depositos.js';
import { pagarAlProveedor } from '../proveedores.js';
import { FALTA_EN_EL_CONTEO } from './datos.js';
import { ventasDeLaCarniceria } from './dinero.js';
import { comprarCanal, comprarInsumos, contar, despiezar, vender } from './hechos.js';
import type { PlanDeLaCarniceria, SemanaDeLaCarniceria } from './plan.js';
import type { Carniceria } from './quien.js';

type Hecho = HechoDeDemo<Carniceria>;

const pagar = (carniceria: Carniceria, proveedorId: string, periodo: { fecha: string; hasta: string }) =>
  pagarAlProveedor(carniceria.actores.dueno, {
    ...{ proveedorId, cuentaBancariaId: carniceria.cuentaBancariaId },
    ...periodo,
  });

/** Los insumos de la semana, que se pagan el mismo día. */
const insumos = (fecha: string): Hecho => ({
  fecha,
  hacer: async (c) => {
    await comprarInsumos(c, fecha);
    await pagar(c, c.proveedores.insumos.id, { fecha, hasta: fecha });
  },
});

/** La canal que llega ese día se despieza el mismo día. */
const canal = (clave: 'res' | 'cerdo', fecha: string): Hecho => ({
  fecha,
  hacer: async (c) => {
    await comprarCanal(c, clave, fecha);
    await despiezar(c, clave, fecha);
  },
});

/** Las canales de res se pagan la semana siguiente; la de cerdo, la última, queda por pagar. */
const pagoDeCanal = ({ primero }: SemanaDeLaCarniceria, anterior: SemanaDeLaCarniceria): Hecho => ({
  fecha: primero,
  hacer: (c) => pagar(c, c.proveedores.canales.id, { fecha: primero, hasta: anterior.ultimo }),
});

const cobro = ({ primero }: SemanaDeLaCarniceria): Hecho => ({
  fecha: primero,
  hacer: (c) =>
    cobrarLoFiado(
      { cliente: c.actores.dueno, cuentaBancariaId: c.cuentaBancariaId, clienteIds: [c.comedorId] },
      { fecha: primero, antesDe: primero },
    ),
});

const deposito = ({ ultimo }: SemanaDeLaCarniceria): Hecho => ({
  fecha: ultimo,
  hacer: (c) => depositarElEfectivo(c.actores.dueno, { cuentaBancariaId: c.cuentaBancariaId, fecha: ultimo }),
});

const conteo = ({ ultimo }: SemanaDeLaCarniceria, falta: number): Hecho => ({
  fecha: ultimo,
  hacer: (c) => contar(c, { fecha: ultimo, articuloId: c.articulos.MOLIDA, falta }),
});

/** Lo que abre cada semana: canales (semanas 1 y 3 de res, la 4 de cerdo), pagos y cobros. */
function alEmpezar(semanas: readonly SemanaDeLaCarniceria[]): Hecho[] {
  const [una, dos, tres, cuatro] = semanas as [
    SemanaDeLaCarniceria,
    SemanaDeLaCarniceria,
    SemanaDeLaCarniceria,
    SemanaDeLaCarniceria,
  ];
  return [
    ...semanas.map(({ primero }) => insumos(primero)),
    canal('res', una.primero),
    pagoDeCanal(dos, una),
    canal('res', tres.primero),
    pagoDeCanal(cuatro, tres),
    canal('cerdo', cuatro.primero),
    ...[dos, tres, cuatro].map(cobro),
  ];
}

/** Todos los hechos, del primero al último; los de un mismo día, en el orden en que se declaran. */
export function historiaDeLaCarniceria(plan: PlanDeLaCarniceria): Hecho[] {
  const [, dos, tres] = plan.semanas as [SemanaDeLaCarniceria, SemanaDeLaCarniceria, SemanaDeLaCarniceria];
  const ventas = ventasDeLaCarniceria(plan).map((venta): Hecho => ({
    fecha: venta.fecha,
    hacer: (c) => vender(c, venta),
  }));
  return enOrdenDeFecha([
    ...alEmpezar(plan.semanas),
    ...ventas,
    ...plan.semanas.slice(0, -1).map(deposito),
    // El primer conteo cuadra y el segundo separa la merma normal.
    conteo(dos, 0),
    conteo(tres, FALTA_EN_EL_CONTEO),
  ]);
}
