import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirPorAprobar, revisarCorreccionDeLinea } from '../../../dominio/ajuste.js';
import { AjusteInvalido } from '../../../dominio/errores-de-ajuste.js';
import { aCentavosEnteros } from '../../../dominio/decimales.js';
import { ajusteSegunLaVista, type AjusteDto, type SolicitudDeCorreccionDeLinea } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import { buscarBloqueando } from './aprobar-ajuste.js';
import type { DependenciasDeAjustes } from './dependencias-de-ajustes.js';

export class CorregirLineaDeAjuste {
  constructor(private readonly dependencias: DependenciasDeAjustes) {}

  /**
   * Cambia la causa, el número del soporte y (en un sobrante) el costo de una línea de un ajuste **de conteo** que
   * espera aprobación (§6.10): el conteo deja los faltantes como `sin_causa_exceptuada` y quien aprueba los reclasifica
   * (con el acta o la denuncia que los respalda). Con `ajustes.aprobar`; no mueve el inventario.
   * @throws RecursoNoEncontrado si el ajuste o la línea no existen, o no se ve su bodega.
   * @throws AjusteNoPorAprobar, AjusteInvalido (si no es de un conteo o el cambio no cumple las reglas).
   */
  async ejecutar(
    operador: Operador,
    solicitud: SolicitudDeCorreccionDeLinea,
    vista: VistaDelKardex,
  ): Promise<AjusteDto> {
    const { unidadDeTrabajo, ajustes, consultasDeAjustes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ajuste = await buscarBloqueando(this.dependencias, solicitud.ajusteId);
      exigirPorAprobar(ajuste.estado);
      if (ajuste.origen !== 'conteo') {
        throw new AjusteInvalido('Solo se corrigen las líneas de un ajuste que nació de un inventario físico.');
      }
      const linea = ajuste.lineas.find((candidata) => candidata.id === solicitud.lineaId);
      if (!linea) throw new RecursoNoEncontrado('La línea del ajuste');
      const costo = solicitud.costoTotal?.trim();
      const cambio = revisarCorreccionDeLinea(linea, {
        causa: solicitud.causa,
        soporteNumero: solicitud.soporteNumero,
        costoTotal: costo ? aCentavosEnteros(costo) : null,
      });
      await ajustes.corregirLinea(linea.id, cambio);
      return ajusteSegunLaVista(await consultasDeAjustes.obtener(ajuste.id), vista);
    });
  }
}
