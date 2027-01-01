import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../../core/compartido/dominio/errores.js';
import { avisosConConfirmacion, type CorreccionDto, type VistaDeCorrecciones } from '../../dto/correccion.dto.js';
import type { CorreccionGuardada } from '../../puertos/repositorio-de-correcciones.js';
import { cambiaAlgo } from './calcular-correccion.js';
import type { DependenciasDeCorrecciones } from './dependencias-de-correcciones.js';
import { pedidasDe, RevisorDeCorrecciones, type Revision } from './revisar-correccion.js';

export interface PendientePorCompletar {
  correccion: CorreccionGuardada;
  dto: CorreccionDto;
  vista: VistaDeCorrecciones;
}

const costosDe = ({ costo, costoNuevo }: Revision['lineas'][number]) => ({
  costoAnterior: deCentavos(costo),
  costoNuevo: deCentavos(costoNuevo),
});

/** Un producto cuyo peso no se pidió corregir, pero que cambia de costo con el nuevo reparto. */
const soloDeCosto = (linea: Revision['lineas'][number]) => {
  const { articuloId, nombre, unidadNombre, buenaOriginal: cantidadOriginal, buena } = linea.producto;
  return {
    ...{ articuloId, nombre, unidadNombre, cantidadOriginal, cantidadAnterior: buena, cantidadCorrecta: buena },
    ...costosDe(linea),
  };
};

/**
 * El costo de cada producto hoy y como quedaría (todavía no está guardado, se calcula al mirar), también de los que no
 * cambian de peso: quien aprueba ve todo lo que va a cambiar antes de que sea irreversible.
 */
function conCostosPropuestos(renglones: CorreccionDto['renglones'], lineas: Revision['lineas']) {
  const pedidos = renglones.map((renglon) => {
    const linea = lineas.find((l) => l.articuloId === renglon.articuloId);
    return linea ? { ...renglon, ...costosDe(linea) } : renglon;
  });
  const yaEstan = new Set(renglones.map((r) => r.articuloId));
  return [...pedidos, ...lineas.filter((l) => !yaEstan.has(l.articuloId) && cambiaAlgo(l)).map(soloDeCosto)];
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
