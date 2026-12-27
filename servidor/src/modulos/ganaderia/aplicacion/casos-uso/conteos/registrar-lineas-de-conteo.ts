import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Conteo } from '../../../dominio/conteo.js';
import type { LineaDeConteo } from '../../../dominio/diferencias-de-conteo.js';
import { ConteoInvalido } from '../../../dominio/errores-de-conteos.js';
import { exigirEspecieUsable } from '../../../dominio/habilitacion-de-especies.js';
import { exigirLineasValidas } from '../../../dominio/reglas-del-conteo.js';
import type { FichaDeConteoDto, SolicitudDeLineaDeConteo, SolicitudDeLineasDeConteo } from '../../dto/conteo.dto.js';
import { exigirLineasDeLote } from './lineas-de-lote.js';
import { conteoParaActualizar, type DependenciasDeConteos } from './dependencias-de-conteos.js';

interface Conteos {
  conteoId: string;
  solicitud: SolicitudDeLineasDeConteo;
}

const aLinea = (l: SolicitudDeLineaDeConteo): LineaDeConteo => ({
  ...l,
  loteId: l.loteId ?? null,
  cabezasEnSistema: null,
});

export class RegistrarLineasDeConteo {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * Reemplaza lo contado: cada línea es un corte (potrero, especie, categoría y propiedad) con sus cabezas. Con
   * `alcance` cambia además cómo se cuenta (por finca o por potrero); sin él, sigue el del conteo. Solo se cambia
   * mientras está abierto.
   * @throws RecursoNoEncontrado si el conteo o un potrero no existen o no se ven.
   * @throws ConteoCerrado si el conteo ya no está abierto.
   * @throws ConteoInvalido si una línea no cumple las reglas o un potrero es de otra finca.
   * @throws EspecieNoHabilitada si la empresa no maneja la especie de una línea.
   */
  ejecutar(operador: Operador, { conteoId, solicitud }: Conteos): Promise<FichaDeConteoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conteo = await conteoParaActualizar(repositorio, conteoId);
      conteo.contarPor(solicitud.alcance ?? conteo.instantanea().alcance);
      const lineas = solicitud.lineas.map(aLinea);
      exigirLineasValidas(lineas, conteo.instantanea().alcance);
      await this.exigirEspeciesYPotreros(operador, { conteo, lineas });
      await exigirLineasDeLote(this.dependencias, conteo, lineas);
      await repositorio.reemplazarLineas(conteo, lineas);
      await repositorio.guardarEstado(conteo);
      return consultas.obtener(conteoId);
    });
  }

  private async exigirEspeciesYPotreros(
    operador: Operador,
    { conteo, lineas }: { conteo: Conteo; lineas: LineaDeConteo[] },
  ): Promise<void> {
    const { configuracion, parcelas } = this.dependencias;
    const habilitadas = await configuracion.especiesHabilitadas(operador);
    for (const especie of new Set(lineas.map((l) => l.especie))) exigirEspecieUsable(especie, habilitadas);
    const { fecha, localidadId } = conteo.instantanea();
    for (const parcelaId of new Set(lineas.map((l) => l.parcelaId))) {
      if (parcelaId === null) continue;
      const potrero = await parcelas.potreroEnFecha(operador, parcelaId, fecha);
      if (potrero.localidadId !== localidadId) throw new ConteoInvalido('El potrero es de otra finca que el conteo.');
    }
  }
}
