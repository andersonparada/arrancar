import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { proyectarMontosDeComputo, type ComputoDeFiniquitoVisible } from '../../dto/computo-de-finiquito.dto.js';
import { proyectarMontosDeRecibo, type FichaDeAprobacion, type ReciboDto } from '../../dto/recibo.dto.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { planillaExistente } from './dependencias-de-planillas.js';
import { ocultarRepartosAjenos } from './repartos-fuera-de-alcance.js';

export class ListarRecibos {
  constructor(
    private readonly dependencias: Pick<DependenciasDeCalculo, 'unidadDeTrabajo' | 'planillas' | 'consultasDeRecibos'>,
  ) {}

  /** Los recibos de la planilla que el usuario ve (por su localidad y su grupo), con sus líneas y avisos; sin dinero si no ve montos. */
  ejecutar(operador: Operador, datos: { planillaId: string; vista: VistaDeMontos }): Promise<ReciboDto[]> {
    const { unidadDeTrabajo, planillas, consultasDeRecibos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await planillaExistente(planillas, datos.planillaId);
      const lista = await consultasDeRecibos.listar(datos.planillaId);
      return lista.map((recibo) => proyectarMontosDeRecibo(recibo, datos.vista));
    });
  }
}

export class ListarComputosDeFiniquito {
  constructor(
    private readonly dependencias: Pick<DependenciasDeCalculo, 'unidadDeTrabajo' | 'planillas' | 'consultasDeRecibos'>,
  ) {}

  /**
   * El detalle de cada prestación de los recibos de un finiquito que el usuario ve (§23.4.4): días, ventana, salario o
   * promedio usado y el que perdió el `max`. Sin `montos.ver` el dinero sale en `null`. Vacío si la planilla no es un finiquito.
   * @throws RecursoNoEncontrado si la planilla no existe o el usuario no la ve.
   */
  ejecutar(
    operador: Operador,
    datos: { planillaId: string; vista: VistaDeMontos },
  ): Promise<ComputoDeFiniquitoVisible[]> {
    const { unidadDeTrabajo, planillas, consultasDeRecibos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = await planillaExistente(planillas, datos.planillaId);
      if (planilla.instantanea().tipo !== 'finiquito') return [];
      const lista = await consultasDeRecibos.computosDeFiniquito(datos.planillaId);
      return lista.map((computo) => proyectarMontosDeComputo(computo, datos.vista));
    });
  }
}

export class CambiosDesdeLaUltimaAprobada {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeCalculo,
      'unidadDeTrabajo' | 'planillas' | 'consultasDeRecibos' | 'cambios' | 'aprobacion' | 'politicas' | 'jornadas'
    >,
  ) {}

  /**
   * La ficha de aprobación (S1): los cambios desde la última planilla aprobada del grupo (altas, salario, cuenta bancaria,
   * novedades de monto y ajustes), cada uno con su autor y su fecha, y cuántos recibos piden un motivo y cuáles motivos exige la política de la empresa. No lleva montos.
   */
  ejecutar(
    operador: Operador,
    datos: { planillaId: string; vista: VistaDeMontos; puedeAprobar: boolean },
  ): Promise<FichaDeAprobacion> {
    const { planillaId, vista } = datos;
    const { unidadDeTrabajo, planillas, consultasDeRecibos, cambios, aprobacion, politicas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = (await planillaExistente(planillas, planillaId)).instantanea();
      const trabajadorIds = (await consultasDeRecibos.listar(planillaId)).map(({ trabajadorId }) => trabajadorId);
      const { desde, cambios: lista } = await cambios.desdeLaUltimaAprobada(
        { planillaId, grupoDePagoId: planilla.grupoDePagoId },
        trabajadorIds,
        vista,
      );
      const politica = await politicas.paraAprobar(operador);
      return {
        planillaId,
        desde,
        cambios: datos.puedeAprobar ? lista : await ocultarRepartosAjenos(this.dependencias.jornadas, lista),
        ...(await aprobacion.hallazgos(planillaId)),
        exigeMotivoBajoMinimo: politica.exigirMotivoBajoMinimo,
        exigeMotivoSinDocumento: politica.exigirMotivoSinDocumento,
      };
    });
  }
}
