import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DatoInvalido } from '../../../../core/compartido/dominio/errores.js';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../../../core/compartido/dominio/fecha-local.js';
import { paginarDocumento } from '../../../dominio/impresion/documento-impreso.js';
import { ImpresionYaAnulada } from '../../../dominio/impresion/errores-de-impresion.js';
import { ImpresionNoEncontrada } from '../../errores-de-impresion.js';
import { NOMBRE_LEGAL_DEL_LIBRO } from '../../../dominio/impresion/libros.js';
import { aImpresionDto, type ImpresionDto } from '../../dto/impresion.dto.js';
import type { Impresion } from '../../puertos/puertos-de-impresion.js';
import { RECURSO_DE_IMPRESIONES, type DependenciasDeImpresion } from './dependencias-de-impresion.js';
import { columna, descripcionDelRango, fechaCorta, fila } from './formato-de-impresion.js';

const MAXIMO_DEL_MOTIVO = 500;

/** Para anular una impresión hay que decir por qué. */
class MotivoDeAnulacionRequerido extends DatoInvalido {
  readonly codigo = 'motivo_de_anulacion_requerido';

  constructor() {
    super(`Escriba el motivo de la anulación (hasta ${MAXIMO_DEL_MOTIVO} caracteres).`, { campo: 'motivo' });
  }
}

/** La constancia: una hoja con lo que se anuló, por qué y cuándo, para guardarla con las hojas marcadas «ANULADA». */
function documentoDeLaConstancia(datos: { impresion: Impresion; motivo: string; hoy: string; nit: string | null }) {
  const { impresion, motivo, hoy, nit } = datos;
  const libro = NOMBRE_LEGAL_DEL_LIBRO[impresion.libro];
  const filas = [
    ['Libro', libro],
    ['Ejercicio y meses', descripcionDelRango(impresion)],
    ['Folios anulados', `del ${impresion.folioDesde} al ${impresion.folioHasta} (${impresion.paginas} hojas)`],
    ['Resolución de habilitación', impresion.resolucionDeHabilitacion ?? 'No registrada'],
    ['Impreso el', fechaCorta(fechaLocalEn(impresion.creadoEn, ZONA_HORARIA_POR_OMISION))],
    ['Anulada el', fechaCorta(hoy)],
    ['NIT de la empresa', nit ?? 'sin NIT'],
    ['Motivo', motivo],
  ].map(([dato, valor]) => fila([dato!, valor!]));
  const aviso = 'Las hojas anuladas se guardan marcadas «ANULADA» junto con esta constancia; sus folios no se reusan.';
  return {
    subtitulos: [aviso],
    bloques: [
      { titulo: 'Constancia de anulación de folios', columnas: [columna('Dato', 28), columna('Detalle', 72)], filas },
    ],
  };
}

/**
 * Anula una impresión por hoja dañada (`impresiones.anular`): la marca con su motivo, imprime la constancia de
 * anulación de sus folios y deja la impresión anterior en la auditoría (permanente), todo en la misma transacción. Los
 * folios no se reusan: se reimprime en folios nuevos.
 */
export class AnularImpresion {
  constructor(private readonly dependencias: DependenciasDeImpresion) {}

  /** @throws ImpresionNoEncontrada, ImpresionYaAnulada, MotivoDeAnulacionRequerido */
  async ejecutar(operador: Operador, id: string, datos: { motivo: string }): Promise<ImpresionDto> {
    const motivo = datos.motivo?.trim() ?? '';
    if (!motivo || motivo.length > MAXIMO_DEL_MOTIVO) throw new MotivoDeAnulacionRequerido();
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const impresion = await this.dependencias.impresiones.buscarParaAnular(id);
      if (!impresion) throw new ImpresionNoEncontrada();
      if (impresion.anuladaEn) throw new ImpresionYaAnulada();
      const constanciaArchivoId = await this.guardarLaConstancia(operador, { impresion, motivo });
      await this.dependencias.impresiones.marcarAnulada(id, {
        anuladaEn: new Date(),
        anuladaPor: operador.usuarioId,
        motivo,
        constanciaArchivoId,
      });
      await this.dependencias.auditoria.registrar({
        recurso: RECURSO_DE_IMPRESIONES,
        registroId: id,
        accion: 'anular',
        anterior: aImpresionDto(impresion),
        motivo,
      });
      return aImpresionDto((await this.dependencias.impresiones.buscar(id))!);
    });
  }

  private async guardarLaConstancia(
    operador: Operador,
    datos: { impresion: Impresion; motivo: string },
  ): Promise<string> {
    const { generador, documentos, identidad, reloj } = this.dependencias;
    const empresa = await identidad.datos(operador);
    const documento = documentoDeLaConstancia({ ...datos, hoy: await reloj.hoy(operador), nit: empresa.nit });
    const pdf = await generador.generar({
      empresa,
      titulo: 'Constancia de anulación de folios',
      subtitulos: documento.subtitulos,
      hojas: paginarDocumento(documento),
      sello: { tipo: 'constancia' },
      resolucion: datos.impresion.resolucionDeHabilitacion,
      leyenda: null,
    });
    const { impresion } = datos;
    const nombre = `${impresion.libro}-folios-${impresion.folioDesde}-${impresion.folioHasta}-constancia-de-anulacion.pdf`;
    return (await documentos.guardar(operador, pdf, { nombre, recursoDueno: RECURSO_DE_IMPRESIONES })).id;
  }
}
