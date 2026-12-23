import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type {
  ContratoDeRenta,
  CubiertaDeParcela,
  DivisionDeContrato,
} from '../../../../core/contratos/parcelas.contratos.js';
import { divisionesDe } from '../../../dominio/divisiones-de-la-rama.js';
import { contratoRigioEntre, contratoVigenteEn } from '../../../dominio/vigencia-de-contrato.js';
import {
  coberturaDe,
  cubiertasPorContrato,
  esEnEspecie,
  type DependenciasDeCobertura,
} from '../../cobertura-de-contratos.js';
import type { ContratoDto } from '../../dto/contrato.dto.js';
import type { ConsultasContratos } from '../../puertos/contratos.js';
import type { NodoDeRamaDeParcelas } from '../../puertos/ramas-de-parcelas.js';

/** Las divisiones bajo las parcelas completas, con lo que Cultivos necesita de cada una. */
export function divisionesDelContrato(
  parcelas: ReadonlyArray<{ parcelaId: string; superficieM2: string | null }>,
  arbol: readonly NodoDeRamaDeParcelas[],
): DivisionDeContrato[] {
  const completas = parcelas.filter(({ superficieM2 }) => superficieM2 === null).map(({ parcelaId }) => parcelaId);
  return divisionesDe(completas, arbol).map((nodo) => ({
    parcelaId: nodo.parcelaId,
    nombre: nodo.nombre,
    madreId: nodo.madreId,
    activa: nodo.activa,
    superficieUtilM2: nodo.superficieUtilM2,
    madreSuperficieUtilM2: nodo.madreSuperficieUtilM2,
  }));
}

/** Lo que dice la renta en el papel, sin la tierra. */
function rentaDe(contrato: ContratoDto) {
  return {
    contratoId: contrato.id,
    numero: contrato.numero,
    localidadId: contrato.localidadId,
    lado: contrato.lado,
    contraparteTerceroId: contrato.contraparteId,
    clase: contrato.clase,
    contraparte: contrato.contraparte,
    estado: contrato.estado,
    formaDeRenta: contrato.formaDeRenta,
    periodicidad: contrato.periodicidad,
    producto: contrato.producto,
    unidadDeEspecie: contrato.unidadDeEspecie,
    articuloId: contrato.articuloId,
    unidadDeEspecieId: contrato.unidadDeEspecieId,
    cantidadPorPeriodo: contrato.cantidadPorPeriodo,
    porcentajeDeCosecha: contrato.porcentajeDeCosecha,
    fechaDeInicio: contrato.fechaDeInicio,
    fechaDeFin: contrato.fechaDeFin,
    prorrogaAutomatica: contrato.prorrogaAutomatica,
    fechaDeTerminacion: contrato.fechaDeTerminacion,
  };
}

function aContratoDeRenta(
  contrato: ContratoDto,
  cobertura: { cubiertas: CubiertaDeParcela[]; arbol: readonly NodoDeRamaDeParcelas[] },
): ContratoDeRenta {
  return {
    ...rentaDe(contrato),
    parcelaIds: contrato.parcelas.map(({ parcelaId }) => parcelaId),
    cubiertas: cobertura.cubiertas,
    divisiones: divisionesDelContrato(contrato.parcelas, cobertura.arbol),
  };
}

type Dependencias = DependenciasDeCobertura & {
  consultasDeContratos: Pick<ConsultasContratos, 'obtener' | 'recibidosSobre'>;
  reloj: Reloj;
};

/** Un contrato para que Cultivos devengue su renta en especie; corre en la transacción de quien pregunta (mediador). */
export class ObtenerContratoDeRenta {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado si no existe o el operador no lo ve. */
  async ejecutar(operador: Operador, datos: { contratoId: string; parcelaIds?: string[] }): Promise<ContratoDeRenta> {
    const { consultasDeContratos, ramas, reloj } = this.dependencias;
    const contrato = await consultasDeContratos.obtener(datos.contratoId);
    const fecha = await reloj.hoy(operador);
    const pedidas = datos.parcelaIds ?? [];
    const cobertura = await coberturaDe(this.dependencias, pedidas, fecha);
    const cubiertas = cubiertasPorContrato(cobertura, pedidas).get(contrato.id) ?? [];
    const arbol = await ramas.de(
      contrato.parcelas.map(({ parcelaId }) => parcelaId),
      fecha,
    );
    return aContratoDeRenta(contrato, { cubiertas, arbol });
  }
}

const seCruzan = (tramo: CubiertaDeParcela, desde: string, hasta: string): boolean =>
  tramo.desde <= hasta && (tramo.hasta === null || tramo.hasta >= desde);

/**
 * Los contratos recibidos con renta en especie que mandan en alguna de las parcelas, sin repetir: los vigentes en
 * `fecha` o, con `hasta`, los que rigieron algún día entre `fecha` y `hasta` aunque ya hayan vencido o terminado.
 */
export class ContratosEnEspecieDeParcelas {
  constructor(private readonly dependencias: DependenciasDeCobertura) {}

  async ejecutar(datos: { parcelaIds: string[]; fecha: string; hasta?: string }): Promise<ContratoDeRenta[]> {
    const { parcelaIds, fecha, hasta } = datos;
    const rige = (contrato: ContratoDto) =>
      hasta === undefined
        ? contrato.estado === 'vigente' && contratoVigenteEn(contrato, fecha)
        : contratoRigioEntre(contrato, { desde: fecha, hasta });
    const cobertura = await coberturaDe(this.dependencias, parcelaIds, fecha);
    const cubiertas = cubiertasPorContrato(cobertura, parcelaIds);
    const manda = (contrato: ContratoDto, parcelaId: string) =>
      (cubiertas.get(contrato.id) ?? []).some(
        (tramo) => tramo.parcelaId === parcelaId && seCruzan(tramo, fecha, hasta ?? fecha),
      );
    const elegidos = new Set(
      parcelaIds.flatMap((id) => cobertura.contratos.filter((c) => esEnEspecie(c) && rige(c) && manda(c, id))),
    );
    return [...elegidos].map((contrato) =>
      aContratoDeRenta(contrato, { cubiertas: cubiertas.get(contrato.id) ?? [], arbol: cobertura.arbol }),
    );
  }
}
