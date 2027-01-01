import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MargenDeMermaTraslapado, MermaSinAlcanceTotal } from '../../../dominio/errores-de-merma.js';
import {
  avisosDelMargen,
  chocan,
  revisarMargen,
  type DatosDeMargen,
  type MargenRevisado,
} from '../../../dominio/margen-de-merma.js';
import { exigeDictamen } from '../../../dominio/merma.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { MargenDeMermaDto } from '../../dto/margen-de-merma.dto.js';
import { RECURSO_DE_MERMAS, type DependenciasDeMermas } from './dependencias-de-mermas.js';

export const AVISO_DE_CONTROL_SIN_DICTAMEN =
  'Su empresa necesita el dictamen de un experto para separar la merma: un porcentaje de control no se aplicará. Consulte a su contador.';

export class RegistrarMargenDeMerma {
  constructor(private readonly dependencias: DependenciasDeMermas) {}

  /**
   * Registra el dictamen de un experto o un porcentaje de control. No se edita: se anula y se registra otro.
   * @throws MermaSinAlcanceTotal, MargenDeMermaInvalido, MargenDeMermaTraslapado, RecursoNoEncontrado.
   */
  async ejecutar(operador: Operador, datos: DatosDeMargen, vista: VistaDelKardex): Promise<MargenDeMermaDto> {
    if (!vista.veTodasLasBodegas) throw new MermaSinAlcanceTotal();
    const margen = revisarMargen(datos);
    const { unidadDeTrabajo, margenes, archivos, consultasDeMargenes, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await margenes.bloquear(operador);
      await this.exigirSinTraslape(margen);
      if (margen.archivoId) await archivos.reclamar(margen.archivoId, operador.usuarioId);
      const id = randomUUID();
      await margenes.agregar({ ...margen, id });
      const dto = await consultasDeMargenes.obtener(id, await reloj.hoy(operador));
      await this.auditar(dto);
      return { ...dto, avisos: await this.avisosDe(operador, margen) };
    });
  }

  private async exigirSinTraslape(margen: MargenRevisado): Promise<void> {
    const cubiertos = await this.dependencias.margenes.cubiertosEntre(margen.valeDesde, margen.valeHasta);
    const choque = cubiertos.find((cubierto) => margen.articulos.some((articulo) => chocan(articulo, cubierto)));
    if (choque) throw new MargenDeMermaTraslapado(choque.articuloNombre);
  }

  private async avisosDe(operador: Operador, margen: MargenRevisado): Promise<string[]> {
    const avisos = avisosDelMargen(margen, await this.dependencias.umbralDelAviso.paraEmpresa(operador));
    if (margen.respaldo === 'dictamen') return avisos;
    const { iva, isr } = await this.dependencias.regimenes.regimenesEn(margen.valeDesde);
    return exigeDictamen(iva, isr) ? [AVISO_DE_CONTROL_SIN_DICTAMEN, ...avisos] : avisos;
  }

  private auditar(dto: MargenDeMermaDto): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_MERMAS,
      registroId: dto.id,
      accion: 'crear',
      anterior: dto,
    });
  }
}
