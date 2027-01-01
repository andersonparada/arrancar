/** La carga de la carnicería (EJ-CARNICERIA): solo con `demo:cargar -- --carniceria`, en la cuenta de la quesería. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import { q } from '../comunes.js';
import { enPaso } from '../paso.js';
import { crearCatalogos } from './catalogos.js';
import {
  configurarVentas,
  crearRecetas,
  darLaBodega,
  encenderLaCaja,
  nombrarAlDueno,
  ponerLosLimitesDeCredito,
} from './configuracion.js';
import { EMPRESA_DE_LA_CARNICERIA, SALDO_INICIAL_DEL_BANCO } from './datos.js';
import { registrarElDictamen } from './dictamen.js';
import { comprarCanal } from './hechos.js';
import { historiaDeLaCarniceria } from './historia.js';
import { planDeLaCarniceria, type PlanDeLaCarniceria } from './plan.js';
import type { ActoresDeLaCarniceria, Carniceria } from './quien.js';

const paso = <T>(nombre: string, trabajo: () => Promise<T>): Promise<T> =>
  enPaso(EMPRESA_DE_LA_CARNICERIA, nombre, trabajo);

async function preparar(actores: ActoresDeLaCarniceria, plan: PlanDeLaCarniceria): Promise<Carniceria> {
  const { dueno } = actores;
  const { empresa } = await dueno.get<{ empresa: { id: string } }>('/api/sesion');
  await paso('dueño nombrado', () => nombrarAlDueno(actores, empresa.id));
  const catalogos = await paso('catálogos', () => crearCatalogos(dueno, empresa.id));
  const ventas = await paso('ventas y cobros', () => configurarVentas(actores, catalogos));
  const recetas = await paso('recetas', () => crearRecetas(dueno, catalogos, plan.fechaDeInicio));
  await paso('bodega', () => darLaBodega(actores, catalogos.bodegaId));
  return { ...catalogos, actores, ventas, recetas };
}

async function saldoInicial(carniceria: Carniceria, plan: PlanDeLaCarniceria): Promise<void> {
  const { actores, empresaId, cuentaBancariaId } = carniceria;
  await actores.dueno.put(`/api/empresas/${empresaId}/carga-inicial`, { fechaDeInicio: plan.fechaDeInicio });
  await actores.dueno.post('/api/bancos/saldos-iniciales', {
    ...{ cuentaBancariaId, tipo: 'credito', fecha: plan.fechaDeApertura, monto: q(SALDO_INICIAL_DEL_BANCO) },
  });
}

export async function cargarCarniceria(actores: ActoresDeLaCarniceria, calendario: CalendarioDeLaDemo): Promise<void> {
  const plan = planDeLaCarniceria(calendario);
  const carniceria = await preparar(actores, plan);
  await paso('saldo inicial', () => saldoInicial(carniceria, plan));
  await paso('dictamen de ejemplo', () => registrarElDictamen(carniceria, plan.fechaDeInicio));
  for (const hecho of historiaDeLaCarniceria(plan)) {
    await paso(`hechos del ${hecho.fecha}`, () => hecho.hacer(carniceria));
  }
  // La canal del día queda en el cuarto frío: el despiece se anota en vivo.
  await paso('la canal de hoy', () => comprarCanal(carniceria, 'res', plan.dia));
  // El mes anterior queda cerrado y el actual, abierto.
  await paso('cierre del mes anterior', () =>
    actores.dueno.post(`/api/inventarios/cierres/${plan.fechaDeInicio}/cerrar`, {}),
  );
  await paso('caja del mostrador', () => encenderLaCaja(carniceria));
  await paso('límites de crédito', () => ponerLosLimitesDeCredito(carniceria));
}
