/** La carga del comercio (DEMO-3): catálogos, saldos iniciales, cuatro meses de hechos y la caja encendida. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import { enPaso } from '../paso.js';
import { crearCatalogos } from './catalogos.js';
import { configurarVentas, encenderLaCaja } from './configuracion.js';
import { EMPRESA_DEL_COMERCIO } from './datos.js';
import { historiaDelComercio } from './historia.js';
import { planDelComercio } from './plan.js';
import { cargarSaldosIniciales } from './saldos-iniciales.js';
import { crearTerceros } from './terceros.js';
import type { ActoresDelComercio, Tienda } from './tienda.js';

interface Sesion {
  empresa: { id: string };
}

const paso = <T>(nombre: string, trabajo: () => Promise<T>): Promise<T> =>
  enPaso(EMPRESA_DEL_COMERCIO, nombre, trabajo);

async function preparar(actores: ActoresDelComercio): Promise<Tienda> {
  const { empresa } = await actores.dueno.get<Sesion>('/api/sesion');
  const catalogos = await paso('catálogos', () => crearCatalogos(actores.dueno, empresa.id));
  const terceros = await paso('terceros', () => crearTerceros(actores.dueno));
  const ventas = await paso('ventas y cobros', () => configurarVentas(actores, catalogos));
  return { ...catalogos, actores, terceros, ventas };
}

export async function cargarComercio(actores: ActoresDelComercio, calendario: CalendarioDeLaDemo): Promise<void> {
  const plan = planDelComercio(calendario);
  const tienda = await preparar(actores);
  await paso('saldos iniciales', () => cargarSaldosIniciales(tienda, plan));
  for (const hecho of historiaDelComercio(plan)) {
    await paso(`hechos del ${hecho.fecha}`, () => hecho.hacer(tienda));
  }
  await paso('caja del mostrador', () => encenderLaCaja(actores, tienda));
}
