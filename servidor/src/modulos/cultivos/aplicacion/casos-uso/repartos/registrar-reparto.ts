import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { Reparto } from '../../../dominio/reparto.js';
import type { RepartoDto, SolicitudDeReparto, VistaDeRepartos } from '../../dto/reparto.dto.js';
import { exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import type { CalculoDeReparto } from './calculador-de-reparto.js';
import { datosDeEventoDeReparto, publicarReparto, type DependenciasDeRepartos } from './dependencias-de-repartos.js';
import { PreparadorDeReparto, type RepartoPreparado } from './preparar-reparto.js';

/** Las líneas de un reparto como las ve la auditoría: ciclo y monto en quetzales. */
function lineasParaAuditar(lineas: Array<{ cicloId: string; montoCentavos: number }>) {
  return lineas.map((linea) => ({ cicloId: linea.cicloId, monto: deCentavos(linea.montoCentavos) }));
}

export class RegistrarReparto {
  private readonly preparador: PreparadorDeReparto;

  constructor(private readonly dependencias: DependenciasDeRepartos) {
    this.preparador = new PreparadorDeReparto(dependencias);
  }

  /**
   * Reparte la bolsa común de la localidad en un mes: una parte a cada ciclo en marcha (por superficie útil y días) y
   * lo no sembrado a gasto. Agrega al auxiliar una fila por ciclo, anuncia el reparto y, si el usuario corrigió las
   * líneas a mano, deja en la auditoría lo propuesto y lo confirmado.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado, RepartoInvalido, RepartoDeMesFuturo, RepartoRepetido, BolsaSinSaldo o
   *   LaborDeCicloCerrado si no se puede repartir eso (ver `PreparadorDeReparto`).
   */
  ejecutar(
    operador: Operador,
    entrada: { solicitud: SolicitudDeReparto; vista: VistaDeRepartos },
  ): Promise<RepartoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      const preparado = await this.preparador.preparar(operador, entrada.solicitud);
      const reparto = Reparto.registrar(Identificador.desde<'Empresa'>(operador.empresaId), preparado.datos);
      await this.guardar(operador, { reparto, ciclos: preparado.ciclos });
      await this.auditarSiSeCorrigio(reparto, preparado);
      return { ...(await consultas.obtener(reparto.id.valor)), avisos: preparado.avisos };
    });
  }

  /** Guarda el reparto, una fila del auxiliar por ciclo (y el ciclo en curso si estaba planificado) y el evento. */
  private async guardar(operador: Operador, { reparto, ciclos }: { reparto: Reparto; ciclos: Ciclo[] }) {
    const { repositorio, auxiliar, ciclos: repositorioDeCiclos } = this.dependencias;
    await repositorio.agregar(reparto);
    const p = reparto.instantanea();
    for (const linea of p.lineas) {
      await auxiliar.agregar({
        empresaId: p.empresaId.valor,
        cicloId: linea.cicloId,
        localidadId: p.localidadId,
        fecha: p.fecha,
        rubroId: p.rubroId,
        parcelaId: null,
        origen: 'reparto',
        origenId: linea.id.valor,
        montoCentavos: linea.montoCentavos,
        esReversa: false,
      });
    }
    for (const ciclo of ciclos) if (ciclo.ponerEnCurso()) await repositorioDeCiclos.guardar(ciclo);
    await publicarReparto(
      this.dependencias,
      datosDeEventoDeReparto({ empresaId: operador.empresaId, reparto, ciclos }),
    );
  }

  /** Corregir el reparto calculado es cambiar dinero a mano: queda la propuesta y lo confirmado (S-11 b). */
  private async auditarSiSeCorrigio(reparto: Reparto, preparado: RepartoPreparado): Promise<void> {
    if (preparado.calculoOriginal === null) return;
    await this.dependencias.auditoria.registrar({
      recurso: 'cultivos.repartos',
      registroId: reparto.id.valor,
      accion: 'corregir',
      anterior: {
        propuesta: propuestaParaAuditar(preparado.calculoOriginal),
        confirmado: confirmadoParaAuditar(reparto),
      },
    });
  }
}

function propuestaParaAuditar({ base, calculado }: CalculoDeReparto) {
  return {
    base,
    lineas: lineasParaAuditar(calculado.lineas),
    montoNoAbsorbido: deCentavos(calculado.montoNoAbsorbidoCentavos),
  };
}

function confirmadoParaAuditar(reparto: Reparto) {
  const { lineas, montoNoAbsorbidoCentavos } = reparto.instantanea();
  return { lineas: lineasParaAuditar(lineas), montoNoAbsorbido: deCentavos(montoNoAbsorbidoCentavos) };
}
