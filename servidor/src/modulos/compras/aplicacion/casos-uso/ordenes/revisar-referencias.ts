import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { OrdenInvalida } from '../../../dominio/errores.js';
import type { LineaPedida } from '../../../dominio/linea-de-orden.js';
import type { OrdenDto, SolicitudDeOrden } from '../../dto/orden.dto.js';
import type { DependenciasDeArmado } from './dependencias.js';

export interface Revision {
  operador: Operador;
  solicitud: SolicitudDeOrden;
  /** La orden como estaba: lo que ya citaba sigue valiendo aunque hoy esté inactivo. */
  anterior: OrdenDto | null;
}

const ALCANCE_DE_LOCALIDADES = 'empresas.localidades';

async function exigirProveedor({ catalogo }: DependenciasDeArmado, { solicitud, anterior }: Revision): Promise<void> {
  const proveedor = await catalogo.proveedor(solicitud.proveedorId);
  if (!proveedor) throw new RecursoNoEncontrado('El proveedor');
  if (!proveedor.activo && anterior?.proveedorId !== solicitud.proveedorId)
    throw new OrdenInvalida('El proveedor está inactivo.');
}

/** La moneda extranjera y la bodega solo existen si la cuenta las maneja. */
async function exigirLoQueLaCuentaManeja(dependencias: DependenciasDeArmado, revision: Revision): Promise<void> {
  const { operador, solicitud } = revision;
  const { moneda, lineas } = solicitud;
  if (moneda !== 'GTQ' && !(await dependencias.monedas.disponibles(operador)).includes(moneda))
    throw new OrdenInvalida(`La moneda ${moneda} no está disponible.`);
  if (moneda !== 'GTQ' && lineas.some((linea) => linea.combustible))
    throw new OrdenInvalida('El combustible se pide en quetzales.');
  const usaBodega = lineas.some((l) => l.destinoDelCosto === 'inventario' || l.articuloId || l.unidadId);
  if (usaBodega && !(await dependencias.modulosActivos.activosPara(operador.cuentaId)).has('inventarios'))
    throw new OrdenInvalida('Esta empresa no lleva bodega: pida lo que necesita como gasto, sin producto ni unidad.');
}

type Referencia = 'conceptoId' | 'articuloId' | 'unidadId';

/** Lo citado por primera vez en esta orden. */
function nuevos(revision: Revision, campo: Referencia): string[] {
  const deAntes = new Set(revision.anterior?.lineas.map((linea) => linea[campo]));
  const ids = revision.solicitud.lineas.map((linea: LineaPedida) => linea[campo]);
  return [...new Set(ids.filter((id): id is string => id !== null && !deAntes.has(id)))];
}

async function exigirCatalogos({ catalogo }: DependenciasDeArmado, revision: Revision): Promise<void> {
  const revisiones = [
    { campo: 'conceptoId', nombre: 'El concepto', consultar: catalogo.conceptosActivos.bind(catalogo) },
    { campo: 'articuloId', nombre: 'El producto', consultar: catalogo.articulosActivos.bind(catalogo) },
    { campo: 'unidadId', nombre: 'La unidad', consultar: catalogo.unidadesActivas.bind(catalogo) },
  ] as const;
  for (const { campo, nombre, consultar } of revisiones) {
    const ids = nuevos(revision, campo);
    if (ids.length === 0) continue;
    const hallados = await consultar(ids);
    if (ids.some((id) => !hallados.has(id))) throw new RecursoNoEncontrado(nombre);
  }
}

async function exigirCentroDeCosto({ catalogo }: DependenciasDeArmado, { solicitud }: Revision): Promise<void> {
  const { localidadId, departamentoId } = solicitud;
  if (localidadId && !(await catalogo.localidadExiste(localidadId))) throw new RecursoNoEncontrado('La localidad');
  if (departamentoId && !(await catalogo.departamentoExiste(departamentoId)))
    throw new RecursoNoEncontrado('El departamento');
}

/**
 * Con localidades en la empresa, quien no las alcanza todas debe decir de cuál es: una orden sin localidad la ve todo
 * el mundo.
 */
async function exigirLocalidadSiToca({ catalogo }: DependenciasDeArmado, revision: Revision): Promise<void> {
  if (revision.solicitud.localidadId) return;
  if (revision.operador.recursosAlcanceTotal?.includes(ALCANCE_DE_LOCALIDADES)) return;
  if (await catalogo.empresaUsaLocalidades()) throw new OrdenInvalida('Elija la localidad de la orden.');
}

/** Todo lo que la orden cita existe, es de la empresa y se puede usar. */
export async function revisarReferencias(dependencias: DependenciasDeArmado, revision: Revision): Promise<void> {
  await exigirProveedor(dependencias, revision);
  await exigirLoQueLaCuentaManeja(dependencias, revision);
  await exigirCatalogos(dependencias, revision);
  await exigirCentroDeCosto(dependencias, revision);
  await exigirLocalidadSiToca(dependencias, revision);
}
