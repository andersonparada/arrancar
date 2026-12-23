import { and, eq } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/parcelas.contratos.js';
import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ContratosDelCierre } from '../aplicacion/casos-uso/cierres/contratos-del-cierre.js';
import type { RepositorioCiclos } from '../aplicacion/puertos/repositorio-ciclos.js';
import type {
  AvisosDeRentaDelCiclo,
  ConfiguracionDeRenta,
  ContratosDeRenta,
  CosechadoParaRenta,
  RentasDelCiclo,
} from '../aplicacion/puertos/renta-en-especie.js';
import { avisosDeRentaEnEspecie, type AvisoDeRentaEnEspecie } from '../dominio/aviso-de-renta-en-especie.js';
import type { Ciclo } from '../dominio/ciclo.js';
import { cosechadoDelContrato } from '../dominio/cosechas-por-contrato.js';
import { cosechadoPorArticulo, cosechasQueCuentan } from '../dominio/lo-cosechado.js';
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
  private readonly delCierre: ContratosDelCierre;

  constructor(
    private readonly dependencias: {
      ciclos: RepositorioCiclos;
      contratos: ContratosDeRenta;
      rentas: RentasDelCiclo;
      cosechado: CosechadoParaRenta;
      politica: ConfiguracionDeRenta;
      reloj: Reloj;
    },
  ) {
    this.delCierre = new ContratosDelCierre(dependencias);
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

  /**
   * La renta en porcentaje solo se debe si hubo alguna cosecha que cuente para ese contrato: antes no hay de qué
   * sacarla. No elige producto: cuenta cualquiera menos los subproductos, salvo que sea el artículo del contrato.
   */
  private async queCorresponden(
    operador: Operador,
    entrada: { ciclo: Ciclo; fecha: string; porAvisar: ContratoDeRenta[] },
  ): Promise<ContratoDeRenta[]> {
    const { ciclo, fecha, porAvisar } = entrada;
    if (!porAvisar.some(esPorcentaje)) return porAvisar;
    const cosechado = cosechadoPorArticulo(await this.dependencias.cosechado.delCiclo(ciclo.id.valor));
    const contratos = await this.delCierre.enPorcentaje(operador, { ciclo, fecha, cosechas: cosechado });
    const politica = await this.dependencias.politica.politica(operador);
    const base = ciclo.baseDeLaCosecha ?? politica.baseDeLaCosecha;
    const { parcelas } = ciclo.instantanea();
    return porAvisar.filter((contrato) => {
      if (!esPorcentaje(contrato)) return true;
      const cosechas = cosechasQueCuentan(cosechado, contrato.articuloId);
      const { total } = cosechadoDelContrato(contrato, { contratos, cosechas, parcelas, base });
      return total !== null && cantidadEnDiezmilesimas(total) > 0n;
    });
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
