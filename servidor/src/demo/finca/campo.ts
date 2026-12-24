/** La finca como lugar: su localidad, sus cuatro lotes, los catálogos de Cultivos y las siembras. */
import type { ClienteDeDemo } from '../cliente.js';
import { crear, q } from '../comunes.js';
import { PRESUPUESTO_DE_P1, SALDO_INICIAL_DE_P1, TIPOS_DE_LABOR_PROPIOS, type Lote } from './datos.js';
import type { Siembras } from './finca.js';
import type { PlanDeLaFinca } from './plan.js';

const LOTES: readonly { codigo: Lote; manzanas: string; uso: string }[] = [
  { codigo: 'M-1', manzanas: '8', uso: 'cultivo_anual' },
  { codigo: 'S-1', manzanas: '3', uso: 'cultivo_anual' },
  { codigo: 'T-1', manzanas: '5', uso: 'cultivo_anual' },
  { codigo: 'P-1', manzanas: '3', uso: 'cultivo_permanente' },
];

/** Los tipos de labor que la cuadrilla de Planilla usa y Cultivos no trae. */
const TIPOS_DE_LA_CUADRILLA = ['Trasplante', 'Limpia', 'Calza', 'Capado', 'Deshije', 'Corte de papaya'];

export async function crearLocalidad(duena: ClienteDeDemo): Promise<string> {
  const tipos = await duena.get<{ id: string }[]>('/api/empresas/tipos-de-localidad');
  return crear(duena, '/api/empresas/localidades', {
    codigo: 'ZAC',
    nombre: 'Zacapa',
    tipoId: tipos[0]!.id,
    codigoEstablecimientoSat: null,
    nombreComercialSat: null,
    departamentoCodigo: '19',
    municipioCodigo: '01',
    direccion: 'Zacapa, Zacapa',
    activo: true,
  });
}

async function parcelas(duena: ClienteDeDemo, localidadId: string, desde: string): Promise<Map<Lote, string>> {
  const tipos = await duena.get<{ id: string; nombre: string }[]>('/api/parcelas/tipos-de-parcela');
  const tipoId = tipos[0]!.id;
  const creadas = new Map<Lote, string>();
  for (const { codigo, manzanas, uso } of LOTES) {
    const medicion = { vigenteDesde: desde, fuente: 'escritura', cantidadOriginal: manzanas };
    const parcela = { localidadId, tipoId, codigo, nombre: `Lote ${codigo}`, formaDeTenencia: 'propia' };
    const id = await crear(duena, '/api/parcelas/parcelas', {
      ...parcela,
      medicion: { ...medicion, unidadOriginal: 'manzana' },
    });
    await duena.post(`/api/parcelas/parcelas/${id}/usos`, { uso, desde });
    creadas.set(codigo, id);
  }
  return creadas;
}

interface Nombrado {
  id: string;
  nombre: string;
  activo?: boolean;
}

const porNombre = (lista: Nombrado[]): Map<string, string> => new Map(lista.map(({ id, nombre }) => [nombre, id]));

async function labores(duena: ClienteDeDemo): Promise<Pick<Siembras, 'rubros' | 'tipos'>> {
  const rubros = porNombre(await duena.get<Nombrado[]>('/api/cultivos/rubros'));
  const tipos = porNombre(await duena.get<Nombrado[]>('/api/cultivos/tipos-de-labor'));
  const rubroId = rubros.get('Labores culturales')!;
  for (const nombre of [...TIPOS_DE_LABOR_PROPIOS, ...TIPOS_DE_LA_CUADRILLA]) {
    const nuevo = { nombre, rubroId, activo: true, esCosecha: nombre.startsWith('Corte') || nombre === 'Tapisca' };
    tipos.set(nombre, await crear(duena, '/api/cultivos/tipos-de-labor', nuevo));
  }
  return { rubros, tipos };
}

/** Sin Ganadería el destino «Silo» nace inactivo: lo activa un usuario, por su ruta. */
async function destinos(duena: ClienteDeDemo): Promise<Map<string, string>> {
  const lista = await duena.get<Nombrado[]>('/api/cultivos/destinos');
  const silo = lista.find(({ nombre }) => nombre === 'Silo')!;
  if (!silo.activo) await duena.put(`/api/cultivos/destinos/${silo.id}`, { nombre: silo.nombre, activo: true });
  return porNombre(lista);
}

async function productos(duena: ClienteDeDemo, articulos: Map<string, string>, destinoDe: Map<string, string>) {
  const cultivos = porNombre(await duena.get<Nombrado[]>('/api/cultivos/cultivos'));
  const principal = (codigo: string, destinoId: string | null) => ({
    articuloId: articulos.get(codigo),
    destinoId,
    papel: 'principal',
  });
  const delMaiz = [principal('MAIZ', destinoDe.get('Grano')!), principal('SILO', destinoDe.get('Silo')!)];
  await duena.put(`/api/cultivos/cultivos/${cultivos.get('Maíz')}/productos`, { productos: delMaiz });
  await duena.put(`/api/cultivos/cultivos/${cultivos.get('Papaya')}/productos`, {
    productos: [principal('PAP', null)],
  });
  return cultivos;
}

interface Contexto {
  plan: PlanDeLaFinca;
  localidadId: string;
  lotes: Map<Lote, string>;
  cultivos: Map<string, string>;
  destinoDe: Map<string, string>;
}

/** Cada lote: su cultivo, su destino, la fecha de siembra de referencia y la producción esperada. */
const CICLOS: readonly { lote: Lote; cultivo: string; destino?: string; siembra: string; esperada?: string }[] = [
  { lote: 'M-1', cultivo: 'Maíz', destino: 'Grano', siembra: '2026-06-08', esperada: '440' },
  { lote: 'S-1', cultivo: 'Maíz', destino: 'Silo', siembra: '2026-07-20', esperada: '60' },
  { lote: 'T-1', cultivo: 'Tabaco', siembra: '2026-09-14', esperada: '150' },
  { lote: 'P-1', cultivo: 'Papaya', siembra: '2026-01-15' },
];

async function sembrar(duena: ClienteDeDemo, contexto: Contexto): Promise<Map<Lote, string>> {
  const { plan, localidadId, lotes, cultivos, destinoDe } = contexto;
  const ciclos = new Map<Lote, string>();
  for (const { lote, cultivo, destino, siembra, esperada } of CICLOS) {
    const fecha = plan.diaDe(siembra);
    const { manzanas } = LOTES.find(({ codigo }) => codigo === lote)!;
    const id = await crear(duena, '/api/cultivos/ciclos', {
      ...{ codigo: lote, nombre: `${cultivo} ${lote}`, localidadId, cultivoId: cultivos.get(cultivo) },
      ...{ clase: cultivo === 'Papaya' ? 'productivo' : 'anual', destinoId: destino ? destinoDe.get(destino) : null },
      ...{ fechaDeSiembraPlaneada: fecha, produccionEsperada: esperada },
      parcelas: [{ parcelaId: lotes.get(lote), cantidad: manzanas, unidad: 'manzana' }],
    });
    await duena.post(`/api/cultivos/ciclos/${id}/siembra`, { fecha });
    ciclos.set(lote, id);
  }
  return ciclos;
}

/** P-1 llega sembrada: lo que costó hasta el inicio y su presupuesto. */
async function cargarLaPapaya(duena: ClienteDeDemo, cicloId: string, siembras: { rubro: string; plan: PlanDeLaFinca }) {
  const { rubro, plan } = siembras;
  await duena.post(`/api/cultivos/ciclos/${cicloId}/saldo-inicial`, {
    fechaDeCorte: plan.correr('2026-05-31'),
    renglones: [{ rubroId: rubro, monto: q(SALDO_INICIAL_DE_P1) }],
  });
  await duena.post(`/api/cultivos/ciclos/${cicloId}/presupuesto`, {
    rubroId: rubro,
    concepto: 'Establecimiento y mantenimiento de la papaya',
    mes: `${plan.inicio.slice(0, 7)}-01`,
    monto: q(PRESUPUESTO_DE_P1),
  });
}

export interface LugarDeLasSiembras {
  plan: PlanDeLaFinca;
  localidadId: string;
  articulos: Map<string, string>;
}

export async function crearSiembras(duena: ClienteDeDemo, lugar: LugarDeLasSiembras): Promise<Siembras> {
  const { plan, localidadId, articulos } = lugar;
  const lotes = await parcelas(duena, localidadId, plan.correr('2026-01-01'));
  const catalogos = await labores(duena);
  const destinoDe = await destinos(duena);
  const cultivos = await productos(duena, articulos, destinoDe);
  const ciclos = await sembrar(duena, { plan, localidadId, lotes, cultivos, destinoDe });
  const rubro = catalogos.rubros.get('Siembra')!;
  await cargarLaPapaya(duena, ciclos.get('P-1')!, { rubro, plan });
  return { ...catalogos, ciclos };
}
