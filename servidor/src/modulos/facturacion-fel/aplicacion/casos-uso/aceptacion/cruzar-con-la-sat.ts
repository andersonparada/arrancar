import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cruzarConLaSat, type PorRevisarConLaSat } from '../../../dominio/solicitud/aceptacion.js';
import { exigirQueNoSeaSoporte } from '../../../dominio/solicitud/resolver.js';
import type { BandejaDeLaSat } from '../../puertos/avisos-de-aceptacion.js';
import type { SolicitudPorMarcar } from '../../puertos/repositorio-de-aceptacion.js';
import { marcarYAvisar, type DependenciasDeAceptacion } from './marcar-aceptacion.js';

interface Dependencias extends DependenciasDeAceptacion {
  laSat: BandejaDeLaSat;
  diasParaRevisar(operador: Operador): Promise<number>;
  ahora: () => Date;
}

export interface ResultadoDelCruce {
  aceptadas: number;
  porRevisar: PorRevisarConLaSat[];
}

/** Da por aceptadas las que ya están en la bandeja de la SAT y señala las que hay que mirar. Nunca rechaza sola. */
export class CruzarConLaSat {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador): Promise<ResultadoDelCruce> {
    const { unidadDeTrabajo, aceptacion, laSat, ahora, diasParaRevisar } = this.dependencias;
    const dias = await diasParaRevisar(operador);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pendientes = await aceptacion.porConfirmar();
      const vistas = await laSat.vistos(
        operador,
        pendientes.map((una) => una.autorizacion),
      );
      const cruce = cruzarConLaSat(pendientes, vistas, { ahora: ahora(), dias });
      for (const una of cruce.aceptadas as SolicitudPorMarcar[]) await this.aceptar(operador, una);
      return { aceptadas: cruce.aceptadas.length, porRevisar: cruce.porRevisar };
    });
  }

  private async aceptar(operador: Operador, { solicitudId }: SolicitudPorMarcar): Promise<void> {
    const solicitud = await this.dependencias.aceptacion.tomar(solicitudId);
    if (!solicitud) return;
    exigirQueNoSeaSoporte(operador, (await this.dependencias.conexiones.consultar(solicitud.conexionId))!);
    const marca = { aceptacion: 'aceptada' as const, motivo: null };
    await marcarYAvisar(this.dependencias, operador, { solicitud, marca });
  }
}
