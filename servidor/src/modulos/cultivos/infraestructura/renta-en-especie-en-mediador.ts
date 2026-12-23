import { and, eq } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/parcelas.contratos.js';
import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import {
  CalculoDeLaBase,
  type DependenciasDelCalculoDeLaBase,
} from '../aplicacion/casos-uso/cierres/calculo-de-la-base.js';
import type { RepositorioCiclos } from '../aplicacion/puertos/repositorio-ciclos.js';
import type {
  AvisosDeRentaDelCiclo,
  ConfiguracionDeRenta,
  ContratosDeRenta,
} from '../aplicacion/puertos/renta-en-especie.js';
import { avisosDeRentaEnEspecie, type AvisoDeRentaEnEspecie } from '../dominio/aviso-de-renta-en-especie.js';
import type { Ciclo } from '../dominio/ciclo.js';
import { cantidadEnDiezmilesimas } from '../dominio/renta-en-especie.js';
import { asignaciones } from './persistencia/asignaciones.tablas.js';

const esPorcentaje = (contrato: ContratoDeRenta): boolean => contrato.formaDeRenta === 'especie_porcentaje';

/** Le pregunta a Parcelas por el mediador por los contratos; corre en la transacción de quien pregunta. */
export class ContratosDeRentaEnMediador implements ContratosDeRenta {
  obtener(operador: Operador, contratoId: string): Promise<ContratoDeRenta> {
    return mediador.enviar(operador, 'parcelas.obtener_contrato_de_renta', { contratoId });
  }

  enEspecieDeParcelas(
    operador: Operador,
    entrada: { parcelaIds: string[]; fecha: string; hasta?: string },
  ): Promise<ContratoDeRenta[]> {
    return mediador.enviar(operador, 'parcelas.contratos_en_especie_de_parcelas', entrada);
  }
}

/**
 * El aviso de R-11 de los costos de un ciclo abierto: un contrato recibido con renta en especie sobre alguna de sus
 * parcelas, vigente hoy, que todavía no tiene renta devengada vigente en el ciclo.
 */
export class AvisosDeRentaDelCicloEnMediador implements AvisosDeRentaDelCiclo {
  private readonly calculo: CalculoDeLaBase;

  constructor(
    private readonly dependencias: DependenciasDelCalculoDeLaBase & {
      ciclos: RepositorioCiclos;
      politica: ConfiguracionDeRenta;
      reloj: Reloj;
    },
  ) {
    this.calculo = new CalculoDeLaBase(dependencias);
  }

  async deCiclo(operador: Operador, cicloId: string): Promise<AvisoDeRentaEnEspecie[]> {
    const { ciclos, contratos, reloj } = this.dependencias;
    const ciclo = await ciclos.buscar(Identificador.desde(cicloId));
    if (!ciclo || ciclo.estaCerrado() || ciclo.instantanea().estado === 'anulado') return [];
    const fecha = await reloj.hoy(operador);
    const enEspecie = await contratos.enEspecieDeParcelas(operador, {
      parcelaIds: ciclo.instantanea().parcelas.map(({ parcelaId }) => parcelaId),
      fecha,
    });
    const conRenta = await this.contratosConRenta(cicloId);
    const porAvisar = enEspecie.filter((contrato) => !conRenta.has(contrato.contratoId));
    return avisosDeRentaEnEspecie(await this.queCorresponden(operador, { ciclo, fecha, porAvisar }), conRenta);
  }

  /** La renta en porcentaje solo se debe cuando la base de ese contrato es mayor que cero: antes no hay de qué sacarla. */
  private async queCorresponden(
    operador: Operador,
    entrada: { ciclo: Ciclo; fecha: string; porAvisar: ContratoDeRenta[] },
  ): Promise<ContratoDeRenta[]> {
    const { ciclo, fecha, porAvisar } = entrada;
    if (!porAvisar.some(esPorcentaje)) return porAvisar;
    const principal = await this.dependencias.rentas.principalDelCultivo(ciclo.instantanea().cultivoId);
    const contratos = await this.calculo.contratosDelCiclo(operador, { ciclo, fecha });
    const { baseDeLaCosecha: baseVigente } = await this.dependencias.politica.politica(operador);
    const corresponden: ContratoDeRenta[] = [];
    for (const contrato of porAvisar) {
      if (!esPorcentaje(contrato)) corresponden.push(contrato);
      else if (principal) {
        const pedido = { ciclo, contrato, contratos, articuloId: principal.articuloId, baseVigente };
        const { total } = await this.calculo.delContrato(pedido);
        if (total !== null && cantidadEnDiezmilesimas(total) > 0n) corresponden.push(contrato);
      }
    }
    return corresponden;
  }

  private async contratosConRenta(cicloId: string): Promise<Set<string>> {
    const filas = await transaccionEnCurso()
      .select({ contratoId: asignaciones.contratoId })
      .from(asignaciones)
      .where(
        and(
          eq(asignaciones.cicloId, cicloId),
          eq(asignaciones.origen, 'renta_en_especie'),
          eq(asignaciones.estado, 'vigente'),
        ),
      );
    return new Set(filas.flatMap(({ contratoId }) => (contratoId ? [contratoId] : [])));
  }
}
