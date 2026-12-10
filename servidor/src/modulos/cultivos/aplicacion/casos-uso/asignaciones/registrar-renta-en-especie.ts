import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Asignacion } from '../../../dominio/asignacion.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { RentaEnEspecieDevengada } from '../../../dominio/eventos.js';
import type { AsignacionDto, SolicitudDeRentaEnEspecie, VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import { exigirCostos, exigirVerContratos } from './dependencias-de-asignaciones.js';
import { datosDeEventoDeRenta } from './eventos-de-renta-en-especie.js';
import { PreparadorDeRentaEnEspecie, type DependenciasDeRentaEnEspecie } from './preparar-renta-en-especie.js';

/** Clave del correlativo de las asignaciones por empresa y año (las rentas comparten el de las demás). */
const CLAVE_DE_CORRELATIVO = 'cultivos.asignaciones';

export class RegistrarRentaEnEspecie {
  private readonly preparador: PreparadorDeRentaEnEspecie;

  constructor(private readonly dependencias: DependenciasDeRentaEnEspecie) {
    this.preparador = new PreparadorDeRentaEnEspecie(dependencias);
  }

  /**
   * Devenga la renta en especie de un mes de un contrato recibido: cantidad × valor de mercado, como costo del ciclo o de
   * la bolsa común (contra «Renta en especie por pagar»). Agrega la fila del auxiliar si hay ciclo, pone el ciclo en curso
   * si estaba planificado y anuncia el devengo.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws SinPermisoDelOrigen si no puede ver los contratos de Parcelas.
   * @throws RecursoNoEncontrado si el ciclo, la localidad, el rubro, el artículo o el contrato no existen o no se ven.
   * @throws LaborDeCicloCerrado si el ciclo está cerrado o anulado.
   * @throws AsignacionInvalida, ContratoSinRentaEnEspecie, RentaFueraDelContrato o RentaYaDevengada según las reglas.
   */
  ejecutar(
    operador: Operador,
    entrada: { solicitud: SolicitudDeRentaEnEspecie; vista: Pick<VistaDeAsignaciones, 'verCostos' | 'contratos'> },
  ): Promise<AsignacionDto> {
    const { unidadDeTrabajo, correlativos, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      exigirVerContratos(entrada.vista);
      const { datos, ciclo, avisos } = await this.preparador.preparar(operador, entrada.solicitud);
      const numero = await correlativos.siguiente(CLAVE_DE_CORRELATIVO, datos.fecha);
      const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
      const asignacion = Asignacion.registrar({ empresaId, ...numero }, datos);
      await this.guardar(operador, { ciclo, asignacion });
      return { ...(await consultas.obtener(asignacion.id.valor)), avisos };
    });
  }

  private async guardar(operador: Operador, { ciclo, asignacion }: { ciclo: Ciclo | null; asignacion: Asignacion }) {
    const { repositorio, auxiliar, ciclos, publicadorDeEventos } = this.dependencias;
    await repositorio.agregar(asignacion);
    if (ciclo) {
      const { id, empresaId, fecha, cicloId, localidadId, rubroId, montoCentavos } = asignacion.instantanea();
      await auxiliar.agregar({
        empresaId: empresaId.valor,
        cicloId: cicloId as string,
        localidadId,
        fecha,
        rubroId,
        parcelaId: null,
        origen: 'renta_en_especie',
        origenId: id.valor,
        montoCentavos,
        esReversa: false,
      });
      if (ciclo.ponerEnCurso()) await ciclos.guardar(ciclo);
    }
    await publicadorDeEventos.publicar([
      new RentaEnEspecieDevengada(datosDeEventoDeRenta({ empresaId: operador.empresaId, ciclo, asignacion })),
    ]);
  }
}
