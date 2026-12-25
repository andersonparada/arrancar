import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type * as contrato from '../../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { exigirFechaDeLabor } from '../../../dominio/datos-de-labor.js';
import { FechaDeLaborInvalida } from '../../../dominio/errores-de-labores.js';
import * as errores from '../../../dominio/errores-de-labores-del-dia.js';
import { jornalesDe, lugarDe, textoDelLugar, unidadesDe } from '../../../dominio/labor-del-dia.js';
import type { CicloAbiertoDeLaFinca, LaborDelDiaNueva, LaboresDelDia } from '../../puertos/labores-del-dia.js';
import type { DependenciasDelDia } from './dependencias.js';

/** Clave del correlativo de las labores, el mismo de las que se registran en Cultivos. */
const CLAVE_DE_CORRELATIVO = 'cultivos.labores';

export interface LaborRegistrada {
  laborDelDiaId: string;
  laborId: string;
  numero: string;
  textoDelLugar: string;
  cicloId: string;
}

interface Contexto {
  operador: Operador;
  orden: contrato.OrdenDeLaboresDelDia;
}

/** Ninguna labor nueva entra en una siembra si en esa fecha se anotan en Cultivos (§10.1). */
async function exigirQueSeAnoteEnElDia({ jornales }: DependenciasDelDia, { operador, orden }: Contexto): Promise<void> {
  const desde = await jornales.rigeDesde(operador);
  if (desde === null || orden.fecha < desde) throw errores.siembraSeAnotaEnCultivos();
}

/** El ciclo tomado, que admite esa fecha (abierto, o cerrado después de ella); si estaba planificado, queda en curso. */
async function cicloParaLaFecha(
  { labores, ciclos, reloj, fechaDeInicio }: DependenciasDelDia,
  { operador, orden }: Contexto,
  cicloId: string,
): Promise<Ciclo> {
  const tomado = await labores.tomarCiclo(cicloId);
  const ciclo = tomado && (await ciclos.buscar(Identificador.desde(cicloId)));
  if (!ciclo || ciclo.instantanea().localidadId !== orden.localidadId) throw new RecursoNoEncontrado('La siembra');
  if (!ciclo.admiteTrabajoDel(orden.fecha)) throw errores.siembraNoDisponible(tomado.nombre, tomado.fechaDeCierre);
  const siembraPlaneada = ciclo.instantanea().fechaDeSiembraPlaneada;
  exigirFechaDeLabor(orden.fecha, { hoy: await reloj.hoy(operador), siembraPlaneada });
  const inicio = await fechaDeInicio.obtener(operador);
  if (inicio !== null && orden.fecha < inicio) {
    throw new FechaDeLaborInvalida(`La labor no puede ser anterior a la fecha de inicio de la empresa (${inicio}).`);
  }
  ciclo.exigirHechoAnteriorAlOcupanteNuevo(orden.fecha);
  if (ciclo.ponerEnCurso()) await ciclos.guardar(ciclo);
  return ciclo;
}

/** Los ciclos se toman por `id`, para no cruzarse con otra cuadrilla que anota en las mismas siembras. */
async function tomarCiclos(dependencias: DependenciasDelDia, contexto: Contexto): Promise<Map<string, Ciclo>> {
  const ids = [...new Set(contexto.orden.tarjetas.map(({ cicloId }) => cicloId))].sort();
  const ciclos = new Map<string, Ciclo>();
  for (const id of ids) ciclos.set(id, await cicloParaLaFecha(dependencias, contexto, id));
  return ciclos;
}

interface Catalogos {
  tipos: Awaited<ReturnType<LaboresDelDia['tiposEnlazados']>>;
  abiertos: CicloAbiertoDeLaFinca[];
  ciclos: Map<string, Ciclo>;
}

/** La fila de la labor de una tarjeta, con el texto de su lugar. */
function armar(tarjeta: contrato.TarjetaPorRegistrar, { operador, orden }: Contexto, catalogos: Catalogos) {
  const tipo = catalogos.tipos.get(tarjeta.laborDePlanillaId);
  if (!tipo) throw errores.laborSinEnlace(tarjeta.nombreDeLaLabor);
  const { parcelas } = catalogos.ciclos.get(tarjeta.cicloId)!.instantanea();
  const { parcelaId, areaM2 } = lugarDe(tarjeta.lugares, parcelas);
  const siembra = catalogos.abiertos.find(({ cicloId }) => cicloId === tarjeta.cicloId)!;
  const fila = {
    id: Identificador.nuevo().valor,
    empresaId: operador.empresaId,
    cicloId: tarjeta.cicloId,
    localidadId: orden.localidadId,
    parcelaId,
    areaTrabajadaM2: areaM2,
    fecha: orden.fecha,
    ...tipo,
    laborDelDiaId: tarjeta.laborDelDiaId,
    jornales: jornalesDe(tarjeta.personas.map(({ parte }) => parte)),
    unidad: tarjeta.unidad,
    unidades: unidadesDe(tarjeta.personas.map(({ unidades }) => unidades)),
  };
  const lote = siembra.parcelas.find((p) => p.parcelaId === parcelaId);
  return { fila, tarjeta, texto: textoDelLugar(siembra.nombre, lote?.nombre) };
}

async function filasDe(dependencias: DependenciasDelDia, contexto: Contexto) {
  const ciclos = await tomarCiclos(dependencias, contexto);
  const { labores } = dependencias;
  const catalogos = {
    ciclos,
    tipos: await labores.tiposEnlazados(),
    abiertos: await labores.ciclosParaLaFecha(contexto.orden.localidadId, contexto.orden.fecha),
  };
  return contexto.orden.tarjetas.map((tarjeta) => armar(tarjeta, contexto, catalogos));
}

/** Numera las labores de un tirón y las guarda con su gente. */
async function guardar(
  { correlativos, labores }: DependenciasDelDia,
  { operador, orden }: Contexto,
  armadas: ReturnType<typeof armar>[],
): Promise<LaborDelDiaNueva[]> {
  const primero = await correlativos.reservar(CLAVE_DE_CORRELATIVO, orden.fecha, armadas.length);
  const filas = armadas.map(({ fila }, i) => ({ ...fila, anio: primero.anio, numero: primero.numero + i }));
  await labores.agregar(filas);
  for (const [i, fila] of filas.entries()) {
    await labores.agregarGente({ ...fila, empresaId: operador.empresaId }, armadas[i]!.tarjeta.personas);
  }
  return filas;
}

/** Registra las labores de las tarjetas nuevas: sin dinero, sin auxiliar y sin publicar jornales. */
export async function registrarNuevas(
  dependencias: DependenciasDelDia,
  contexto: Contexto,
): Promise<LaborRegistrada[]> {
  if (contexto.orden.tarjetas.length === 0) return [];
  await exigirQueSeAnoteEnElDia(dependencias, contexto);
  const armadas = await filasDe(dependencias, contexto);
  const filas = await guardar(dependencias, contexto, armadas);
  return filas.map(({ id, anio, numero, laborDelDiaId, cicloId }, i) => ({
    laborDelDiaId,
    laborId: id,
    cicloId,
    numero: anio === 0 ? `${numero}` : `${anio}-${numero}`,
    textoDelLugar: armadas[i]!.texto,
  }));
}
