import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../../core/compartido/dominio/errores.js';
import { avisosConConfirmacion, type CorreccionDto, type VistaDeCorrecciones } from '../../dto/correccion.dto.js';
import type { CorreccionGuardada } from '../../puertos/repositorio-de-correcciones.js';
import type { DependenciasDeCorrecciones } from './dependencias-de-correcciones.js';
import { pedidasDe, RevisorDeCorrecciones, type Revision } from './revisar-correccion.js';

export interface PendientePorCompletar {
  correccion: CorreccionGuardada;
  dto: CorreccionDto;
  vista: VistaDeCorrecciones;
}

/** El costo de cada producto hoy y como quedaría: todavía no está guardado, se calcula al mirar. */
function conCostosPropuestos(renglones: CorreccionDto['renglones'], lineas: Revision['lineas']) {
  return renglones.map((renglon) => {
    const linea = lineas.find((l) => l.articuloId === renglon.articuloId);
    if (!linea) return renglon;
    return { ...renglon, costoAnterior: deCentavos(linea.costo), costoNuevo: deCentavos(linea.costoNuevo) };
  });
}

/**
 * Lo que la ficha de una pendiente necesita para decidir: los avisos de hoy y la huella que se devuelve al aprobar (solo
 * a quien ve todas las bodegas: a los demás no se les revela nada de otras) y si quien mira puede aprobarla.
 */
export class FichaDeLaPendiente {
  private readonly revisor: RevisorDeCorrecciones;

  constructor(private readonly dependencias: DependenciasDeCorrecciones) {
    this.revisor = new RevisorDeCorrecciones(dependencias);
  }

  async completar(operador: Operador, { correccion, dto, vista }: PendientePorCompletar): Promise<CorreccionDto> {
    const base = {
      ...dto,
      boletaObligatoria: await this.dependencias.politica.boletaObligatoria(operador),
      aprobacion: await this.aprobacion(operador, correccion),
    };
    if (!vista.veTodasLasBodegas) return base;
    try {
      return { ...base, ...(await this.revisada(operador, { correccion, dto, vista })) };
    } catch (error) {
      // Lo que ya no deja aprobarla se dice en la ficha, para que se pueda rechazar o retirar.
      if (!(error instanceof ReglaDeNegocioInfringida || error instanceof DatoInvalido)) throw error;
      return { ...base, impedimento: error.message };
    }
  }

  private async revisada(operador: Operador, { correccion, dto, vista }: PendientePorCompletar) {
    const lote = await this.dependencias.correcciones.lote(correccion.ordenId);
    const { avisos, huella, lineas } = await this.revisor.revisar(operador, {
      ...{ lote: lote!, pedidas: pedidasDe(correccion), boletaArchivoId: correccion.boletaArchivoId, bloquear: false },
    });
    const renglones = vista.verCostos ? conCostosPropuestos(dto.renglones, lineas) : dto.renglones;
    return { avisos: avisosConConfirmacion(avisos), huella, renglones };
  }

  private async aprobacion(operador: Operador, { creadoPor, loteAnotadoPor }: CorreccionGuardada) {
    const { politica } = this.dependencias;
    const propia = [creadoPor, loteAnotadoPor].includes(operador.usuarioId);
    const puede =
      !propia || (await politica.laEmpresaDejaAprobarLoPropio(operador)) || (await politica.esElDueno(operador));
    return { propia, puede };
  }
}
