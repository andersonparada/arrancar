/** La carga de la quesería (EJ-QUESERIA): solo con `demo:cargar -- --queseria`. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import { q } from '../comunes.js';
import { enPaso } from '../paso.js';
import { crearCatalogos } from './catalogos.js';
import { configurarVentas, crearLaReceta, encenderLaCaja } from './configuracion.js';
import { EMPRESA_DE_LA_QUESERIA, SALDO_INICIAL_DEL_BANCO } from './datos.js';
import { comprarLeche } from './hechos.js';
import { historiaDeLaQueseria } from './historia.js';
import { planDeLaQueseria, type PlanDeLaQueseria } from './plan.js';
import type { ActoresDeLaQueseria, Queseria } from './quien.js';

const paso = <T>(nombre: string, trabajo: () => Promise<T>): Promise<T> =>
  enPaso(EMPRESA_DE_LA_QUESERIA, nombre, trabajo);

async function preparar(actores: ActoresDeLaQueseria, plan: PlanDeLaQueseria): Promise<Queseria> {
  const { duena } = actores;
  const { empresa } = await duena.get<{ empresa: { id: string } }>('/api/sesion');
  const catalogos = await paso('catálogos', () => crearCatalogos(duena, empresa.id));
  const ventas = await paso('ventas y cobros', () => configurarVentas(actores, catalogos));
  const receta = await paso('receta', () => crearLaReceta(duena, catalogos, plan.fechaDeInicio));
  return { ...catalogos, actores, ventas, receta };
}

async function saldoInicial(queseria: Queseria, plan: PlanDeLaQueseria): Promise<void> {
  const { actores, empresaId, cuentaBancariaId } = queseria;
  await actores.duena.put(`/api/empresas/${empresaId}/carga-inicial`, { fechaDeInicio: plan.fechaDeInicio });
  await actores.duena.post('/api/bancos/saldos-iniciales', {
    ...{ cuentaBancariaId, tipo: 'credito', fecha: plan.fechaDeApertura, monto: q(SALDO_INICIAL_DEL_BANCO) },
  });
}

export async function cargarQueseria(actores: ActoresDeLaQueseria, calendario: CalendarioDeLaDemo): Promise<void> {
  const plan = planDeLaQueseria(calendario);
  const queseria = await preparar(actores, plan);
  await paso('saldo inicial', () => saldoInicial(queseria, plan));
  for (const hecho of historiaDeLaQueseria(plan)) {
    await paso(`hechos del ${hecho.fecha}`, () => hecho.hacer(queseria));
  }
  // La leche del día queda en el cuarto frío: la tina se anota en vivo.
  await paso('la leche de hoy', () => comprarLeche(queseria, plan.dia));
  // El mes anterior queda cerrado y el actual, abierto.
  await paso('cierre del mes anterior', () =>
    actores.duena.post(`/api/inventarios/cierres/${plan.fechaDeInicio}/cerrar`, {}),
  );
  await paso('caja del mostrador', () => encenderLaCaja(queseria));
}
