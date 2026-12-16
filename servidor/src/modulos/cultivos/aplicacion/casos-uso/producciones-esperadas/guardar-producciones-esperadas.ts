import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { validarProduccionesEsperadas } from '../../../dominio/produccion-esperada.js';
import type { ProduccionEsperadaDto, SolicitudDeProduccionesEsperadas } from '../../dto/produccion-esperada.dto.js';
import { cicloAbiertoParaPresupuesto } from '../presupuesto/dependencias-de-presupuesto.js';
import type { DependenciasDeProduccionesEsperadas } from './dependencias-de-producciones-esperadas.js';

interface ProduccionesPorGuardar {
  cicloId: string;
  solicitud: SolicitudDeProduccionesEsperadas;
}

/** Lo que cambia el costo de las cosechas: qué coproductos y cuánto se espera de cada uno. */
function llaveDeCambio(producciones: readonly { articuloId: string; cantidad: string }[]): string {
  return JSON.stringify(
    producciones
      .map(({ articuloId, cantidad }) => ({ articuloId, cantidad: Number(cantidad) }))
      .sort((a, b) => a.articuloId.localeCompare(b.articuloId)),
  );
}

export class GuardarProduccionesEsperadas {
  constructor(private readonly dependencias: DependenciasDeProduccionesEsperadas) {}

  /**
   * Reemplaza la lista de producciones esperadas por coproducto del ciclo (en la unidad base de cada artículo). Si ya había
   * y la lista cambió o se vació, queda constancia con el antes y el después: mueve el costo de las cosechas.
   * @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve.
   * @throws CicloNoAbierto si el ciclo está cerrado o anulado.
   * @throws ProduccionEsperadaInvalida si un artículo no es coproducto del cultivo, se repite o la cantidad no vale.
   */
  ejecutar(operador: Operador, { cicloId, solicitud }: ProduccionesPorGuardar): Promise<ProduccionEsperadaDto[]> {
    const { unidadDeTrabajo, ciclos, repositorio, consultas, referencias } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ciclo = await cicloAbiertoParaPresupuesto(ciclos, cicloId);
      const { cultivoId, destinoId, localidadId } = ciclo.instantanea();
      const delCultivo = await referencias.productosDelCultivo(cultivoId);
      const coproductos = delCultivo.filter(
        (producto) =>
          producto.papel === 'coproducto' &&
          !producto.cuentaEnProduccion &&
          (producto.destinoId === null || producto.destinoId === destinoId),
      );
      const validas = validarProduccionesEsperadas(
        solicitud.producciones,
        new Set(coproductos.map((producto) => producto.articuloId)),
      );
      const anteriores = await consultas.listar(cicloId);
      await repositorio.reemplazar({ id: cicloId, empresaId: operador.empresaId, localidadId }, validas);
      const actuales = await consultas.listar(cicloId);
      await this.auditarSiCambio(cicloId, anteriores, actuales);
      return actuales;
    });
  }

  private async auditarSiCambio(
    cicloId: string,
    anteriores: ProduccionEsperadaDto[],
    actuales: ProduccionEsperadaDto[],
  ): Promise<void> {
    if (anteriores.length === 0 || llaveDeCambio(anteriores) === llaveDeCambio(actuales)) return;
    await this.dependencias.auditoria.registrar({
      recurso: 'cultivos.ciclos',
      registroId: cicloId,
      accion: 'corregir',
      anterior: { produccionesEsperadasAntes: anteriores, produccionesEsperadasDespues: actuales },
    });
  }
}
