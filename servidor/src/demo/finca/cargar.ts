/** La carga de la finca (DEMO-2): lo que hay el primer día y, en orden de fecha, todo lo que pasó después. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import { enPaso } from '../paso.js';
import { crearLocalidad, crearSiembras } from './campo.js';
import { crearCatalogos } from './catalogos.js';
import { asignarAccesos, configurarLaEmpresa, registrarDatosPatronales } from './configuracion.js';
import { EMPRESA_DE_LA_FINCA } from './datos.js';
import type { ActoresDeLaFinca, Finca } from './finca.js';
import { historiaDeLaFinca } from './historia.js';
import { contratarCuadrilla, prepararElGrupo } from './personal.js';
import { planDeLaFinca, type PlanDeLaFinca } from './plan.js';
import { configurarVentas } from './ventas-catalogos.js';

interface Sesion {
  empresa: { id: string };
}

const paso = <T>(nombre: string, trabajo: () => Promise<T>): Promise<T> => enPaso(EMPRESA_DE_LA_FINCA, nombre, trabajo);

async function preparar(actores: ActoresDeLaFinca, plan: PlanDeLaFinca): Promise<Finca> {
  const { duena, soporte } = actores;
  const { empresa } = await duena.get<Sesion>('/api/sesion');
  await paso('configuración', () =>
    configurarLaEmpresa(soporte, { empresaId: empresa.id, origenDesde: plan.calendario.origenDesde }),
  );
  const catalogos = await paso('catálogos', () => crearCatalogos(duena, { plan, empresaId: empresa.id }));
  const localidadId = await paso('localidad', () => crearLocalidad(duena));
  const { articulos, bodegaId } = catalogos;
  const siembras = await paso('siembras', () => crearSiembras(duena, { plan, localidadId, articulos }));
  const ventas = await paso('ventas y cobros', () => configurarVentas(duena, { articulos, bodegaId }));
  await paso('datos patronales', () => registrarDatosPatronales(duena));
  const lugar = { plan, localidadId };
  const grupo = await paso('grupo de pago', () => prepararElGrupo(duena, lugar));
  const asignable = { ...grupo, localidadId, bodegaId, cajaDirectaId: ventas.cajaDirectaId };
  await paso('accesos', () => asignarAccesos(actores, asignable));
  const cuadrilla = await paso('personal', () => contratarCuadrilla(actores, lugar, grupo));
  return { ...catalogos, ...siembras, localidadId, plan, actores, ventas, cuadrilla };
}

export async function cargarFinca(actores: ActoresDeLaFinca, calendario: CalendarioDeLaDemo): Promise<void> {
  const plan = planDeLaFinca(calendario);
  const finca = await preparar(actores, plan);
  for (const hecho of historiaDeLaFinca(plan)) {
    await paso(`hechos del ${hecho.fecha}`, () => hecho.hacer(finca));
  }
}
