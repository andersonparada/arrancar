import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { contratoMasCercano, lineaDe, type MadresDeParcelas } from '../../../dominio/contratos-de-la-rama.js';
import { divisionesDe } from '../../../dominio/divisiones-de-la-rama.js';
import { avisosDeDivisionesDelContrato } from '../../../dominio/avisos-de-contrato-y-divisiones.js';
import { aContratoDeLaRama, madresDe, type DependenciasDeCobertura } from '../../cobertura-de-contratos.js';
import type { ContratoDto, DivisionCubiertaDto } from '../../dto/contrato.dto.js';
import type { NodoDeRamaDeParcelas } from '../../puertos/ramas-de-parcelas.js';

export interface LotesDelContrato {
  divisiones: DivisionCubiertaDto[];
  avisos: string[];
}

/** El contrato, el árbol de sus parcelas y los demás contratos recibidos sobre él, con la fecha de hoy. */
interface RamaDelContrato {
  contrato: ContratoDto;
  arbol: NodoDeRamaDeParcelas[];
  madres: MadresDeParcelas;
  otros: ContratoDto[];
  hoy: string;
}

async function ramaDelContrato(
  { ramas, consultasDeContratos }: DependenciasDeCobertura,
  contrato: ContratoDto,
  hoy: string,
): Promise<RamaDelContrato | null> {
  const propias = contrato.parcelas.map(({ parcelaId }) => parcelaId);
  const arbol = await ramas.de(propias, hoy);
  const debajo = divisionesDe(propias, arbol).map(({ parcelaId }) => parcelaId);
  const madres = madresDe(arbol);
  const lineas = propias.flatMap((id) => lineaDe(id, madres));
  // Sin terrenos ni divisiones de por medio no hay nada que comparar: basta el aviso de traslape de siempre.
  if (debajo.length === 0 && lineas.length === propias.length) return null;
  const todos = await consultasDeContratos.recibidosSobre([...new Set([...lineas, ...debajo])]);
  return { contrato, arbol, madres, otros: todos.filter(({ id }) => id !== contrato.id), hoy };
}

/** Las divisiones activas bajo las parcelas completas del contrato, con quién manda hoy en cada una. */
function divisionesCubiertas({ contrato, arbol, madres, otros, hoy }: RamaDelContrato): DivisionCubiertaDto[] {
  const completas = contrato.parcelas.filter(({ superficieM2 }) => superficieM2 === null).map((p) => p.parcelaId);
  const deLaRama = otros.map(aContratoDeLaRama);
  return divisionesDe(completas, arbol)
    .filter(({ activa }) => activa)
    .map(({ parcelaId, madreId, codigo, nombre }) => {
      const propias = new Set(contrato.parcelas.map((parcela) => parcela.parcelaId));
      const aDistancia = lineaDe(parcelaId, madres).findIndex((id) => propias.has(id));
      const otro = contratoMasCercano({ parcelaId, fecha: hoy, aDistancia }, madres, deLaRama);
      const mandaOtro = otro && { contratoId: otro.contratoId, numero: otro.numero, hasta: otro.hasta };
      return { parcelaId, madreId, codigo, nombre, mandaOtro };
    });
}

/**
 * «Lotes que cubre» y los avisos sobre divisiones de un contrato recibido (`diseno-centros-de-costo.md` §5.4). Uno
 * otorgado o anulado no cubre ninguna; los avisos son solo de un contrato vigente.
 */
export async function lotesDelContrato(
  dependencias: DependenciasDeCobertura & { reloj: Reloj },
  operador: Operador,
  contrato: ContratoDto,
): Promise<LotesDelContrato> {
  const nada = { divisiones: [], avisos: [] };
  if (contrato.lado !== 'recibido' || contrato.estado === 'anulado') return nada;
  const rama = await ramaDelContrato(dependencias, contrato, await dependencias.reloj.hoy(operador));
  if (!rama) return nada;
  return {
    divisiones: divisionesCubiertas(rama),
    avisos: contrato.estado === 'vigente' ? avisosDeDivisionesDelContrato(rama) : [],
  };
}
