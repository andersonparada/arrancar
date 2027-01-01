/** La carga de la oficina contable: A, C y B, en ese orden, por la API y con sus usuarios. */
import type { ClienteDeDemo } from '../cliente.js';
import type { CalendarioDeLaDemo } from '../calendario.js';
import { enPaso } from '../paso.js';
import { importarLaBandeja } from './bandeja.js';
import { crearCatalogos } from './catalogos.js';
import { cerrarLaCargaInicial, cerrarMeses, iniciarContabilidad } from './contabilidad.js';
import { EMPRESAS_DE_LA_OFICINA, type EmpresaDeLaOficina } from './datos.js';
import { declararMesesPresentados } from './declaraciones.js';
import { activar, type ActoresDeLaOficina, type Libros } from './empresa.js';
import { cargarLosMeses } from './meses.js';
import { planDeLaOficina } from './plan.js';
import { configurarPlanilla, contratar, type Personal } from './planilla.js';
import { q } from '../comunes.js';

export interface SesionesDeLaOficina extends ActoresDeLaOficina {
  soporte: ClienteDeDemo;
}

interface EnSesion {
  id: string;
  nit: string;
}

interface Carga {
  actores: SesionesDeLaOficina;
  calendario: CalendarioDeLaDemo;
}

const conAuxiliar = ({ clave }: EmpresaDeLaOficina): boolean => clave !== 'B';

/** La empresa activa de cada quien, sus catálogos y lo que hay antes del primer hecho. */
async function abrir({ actores, calendario }: Carga, empresa: EmpresaDeLaOficina, en: EnSesion): Promise<Libros> {
  const { contadora, auxiliar } = actores;
  await activar(contadora, en.id);
  if (conAuxiliar(empresa)) await activar(auxiliar, en.id);
  const plan = planDeLaOficina(calendario, empresa);
  await contadora.put(`/api/empresas/${en.id}/carga-inicial`, { fechaDeInicio: plan.fechaDeInicio });
  const catalogos = await crearCatalogos(contadora, empresa);
  await contadora.post('/api/bancos/saldos-iniciales', {
    ...{ cuentaBancariaId: catalogos.cuentaBancariaId, tipo: 'credito' },
    ...{ fecha: plan.fechaDeApertura, monto: q(empresa.aperturaDeBanco) },
  });
  const registra = conAuxiliar(empresa) ? auxiliar : contadora;
  return { ...catalogos, id: en.id, empresa, plan, registra, contadora };
}

async function personalDe(libros: Libros, actores: SesionesDeLaOficina): Promise<Personal | null> {
  if (!libros.empresa.llevaPlanilla) return null;
  await configurarPlanilla(libros, actores.soporte);
  return contratar(libros, actores);
}

/** De A quedan cerrados los tres primeros meses y el último, listo para cerrar en vivo; de B, el primero. */
const mesesPorCerrar = ({ plan }: Libros): string[] => plan.meses.slice(0, -1).map(({ mes }) => mes);

async function cargarEmpresa(carga: Carga, empresa: EmpresaDeLaOficina, en: EnSesion): Promise<void> {
  const libros = await abrir(carga, empresa, en);
  if (empresa.llevaContabilidad) await iniciarContabilidad(libros);
  await cerrarLaCargaInicial(libros);
  await cargarLosMeses(libros, await personalDe(libros, carga.actores));
  await declararMesesPresentados(libros);
  if (empresa.clave === 'A') await importarLaBandeja(libros, en.nit);
  if (empresa.llevaContabilidad) await cerrarMeses(libros, mesesPorCerrar(libros));
}

/** Las empresas de la cuenta, con su NIT, como las ve la contadora. */
export async function empresasDeLaOficina(contadora: ClienteDeDemo): Promise<Map<string, EnSesion>> {
  const lista = await contadora.get<{ id: string; nombre: string; nit: string }[]>('/api/empresas');
  return new Map(lista.map(({ nombre, ...en }) => [nombre, en]));
}

export async function cargarOficina(actores: SesionesDeLaOficina, calendario: CalendarioDeLaDemo): Promise<void> {
  const empresas = await empresasDeLaOficina(actores.contadora);
  for (const empresa of EMPRESAS_DE_LA_OFICINA) {
    const en = empresas.get(empresa.nombre)!;
    await enPaso(empresa.nombre, 'carga de la oficina', () => cargarEmpresa({ actores, calendario }, empresa, en));
  }
}
