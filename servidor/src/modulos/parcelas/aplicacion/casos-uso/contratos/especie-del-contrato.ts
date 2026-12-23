import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeContrato, RentaDeContrato } from '../../../dominio/datos-de-contrato.js';
import {
  EleccionDeInventariosInvalida,
  FaltaElegirDeInventarios,
  RequiereInventarios,
} from '../../../dominio/errores-de-contrato.js';
import type { ContratoDto } from '../../dto/contrato.dto.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';

/** El nombre de la unidad cabe en el texto del contrato hasta este largo; si no, se escribe su símbolo. */
const LARGO_DE_LA_UNIDAD = 30;

export type EspecieDelContrato = Pick<RentaDeContrato, 'articuloId' | 'unidadDeEspecieId' | 'unidadDeEspecie'>;

/** El contrato como estaba: de él importa lo que ya tenía elegido de Inventarios. */
type Anterior = Pick<ContratoDto, 'articuloId' | 'unidadDeEspecieId' | 'unidadDeEspecie'>;

interface Entrada {
  datos: Omit<DatosDeContrato, 'contraparteId'>;
  /** Nulo al registrar. */
  anterior: Anterior | null;
}

const enEspecie = (forma: DatosDeContrato['formaDeRenta']): boolean =>
  forma === 'especie_cantidad' || forma === 'especie_porcentaje';

/**
 * El artículo y la unidad de Inventarios con que queda la renta en especie (`diseno-cultivos.md`, CU-5de §5). Lo que el
 * contrato ya tenía se conserva sin mirar Inventarios; lo nuevo exige el módulo activo y un registro activo. La unidad
 * elegida escribe además el texto de la unidad.
 * @throws RequiereInventarios si elige algo nuevo con Inventarios apagado.
 * @throws EleccionDeInventariosInvalida si no existe, está inactivo o es de otra empresa.
 * @throws FaltaElegirDeInventarios si la empresa lo exige y falta.
 */
export async function especieDelContrato(
  dependencias: DependenciasDeContratos,
  operador: Operador,
  { datos, anterior }: Entrada,
): Promise<EspecieDelContrato> {
  if (!enEspecie(datos.formaDeRenta))
    return { articuloId: null, unidadDeEspecieId: null, unidadDeEspecie: datos.unidadDeEspecie };
  const conInventarios = (await dependencias.modulosActivos.activosPara(operador.cuentaId)).has('inventarios');
  const contexto = { dependencias, conInventarios, anterior };
  const articuloId = await articuloElegido(contexto, datos);
  const unidad = await unidadElegida(contexto, datos);
  const especie = { articuloId, ...unidad };
  if (conInventarios) await exigirLoObligatorio(dependencias, operador, { datos, especie });
  return especie;
}

interface Contexto {
  dependencias: DependenciasDeContratos;
  conInventarios: boolean;
  anterior: Anterior | null;
}

async function articuloElegido(
  { dependencias, conInventarios, anterior }: Contexto,
  { articuloId }: Entrada['datos'],
): Promise<string | null> {
  if (articuloId === null || articuloId === anterior?.articuloId) return articuloId;
  if (!conInventarios) throw new RequiereInventarios();
  if (!(await dependencias.referencias.articuloActivo(articuloId)))
    throw new EleccionDeInventariosInvalida('articuloId');
  return articuloId;
}

async function unidadElegida(
  { dependencias, conInventarios, anterior }: Contexto,
  datos: Entrada['datos'],
): Promise<Pick<EspecieDelContrato, 'unidadDeEspecieId' | 'unidadDeEspecie'>> {
  const { unidadDeEspecie } = datos;
  const unidadDeEspecieId = datos.formaDeRenta === 'especie_cantidad' ? datos.unidadDeEspecieId : null;
  if (unidadDeEspecieId === null) return { unidadDeEspecieId, unidadDeEspecie };
  if (unidadDeEspecieId === anterior?.unidadDeEspecieId)
    return { unidadDeEspecieId, unidadDeEspecie: anterior.unidadDeEspecie };
  if (!conInventarios) throw new RequiereInventarios();
  const unidad = await dependencias.referencias.unidadActiva(unidadDeEspecieId);
  if (!unidad) throw new EleccionDeInventariosInvalida('unidadDeEspecieId');
  const texto = unidad.nombre.trim().length > LARGO_DE_LA_UNIDAD ? unidad.simbolo : unidad.nombre;
  return { unidadDeEspecieId, unidadDeEspecie: texto.trim() };
}

/** Solo en los contratos que Cultivos devenga: recibidos, en especie y que no sean aparcería. */
async function exigirLoObligatorio(
  { configuracion }: DependenciasDeContratos,
  operador: Operador,
  { datos, especie }: { datos: Entrada['datos']; especie: EspecieDelContrato },
): Promise<void> {
  if (datos.lado !== 'recibido' || datos.clase === 'aparceria') return;
  if ((await configuracion.pedirArticuloEnContratos(operador)) !== 'obligatorio') return;
  if (especie.articuloId === null) throw new FaltaElegirDeInventarios('articuloId');
  if (datos.formaDeRenta === 'especie_cantidad' && especie.unidadDeEspecieId === null)
    throw new FaltaElegirDeInventarios('unidadDeEspecieId');
}
