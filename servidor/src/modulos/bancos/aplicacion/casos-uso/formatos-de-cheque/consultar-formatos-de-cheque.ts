import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { FormatoDeChequeInvalido } from '../../../dominio/errores-de-impresion.js';
import type { PlantillaParaLaCuentaDto } from '../../dto/plantilla-de-cheque.dto.js';
import { versionDeLaBase } from '../../formatos-de-cheque/bases-de-cheque.js';
import { paraLaCuenta } from '../../formatos-de-cheque/dtos-de-plantillas.js';
import type { FormatoDeChequeDetalleDto, FormatoDeChequeDto } from '../../dto/formato-de-cheque.dto.js';
import { PresentadorDeFormatos } from '../../formatos-de-cheque/presentador-de-formatos.js';
import { resolverFormato } from '../../formatos-de-cheque/resolucion-de-formato.js';
import type { DependenciasDeFormatosDeCheque } from './dependencias-de-formatos-de-cheque.js';

type Lectura = Pick<DependenciasDeFormatosDeCheque, 'unidadDeTrabajo' | 'consultas' | 'plantillas'>;

/** Los formatos de la cuenta, ordenados por nombre. */
export class ListarFormatosDeCheque {
  private readonly presentador: PresentadorDeFormatos;

  constructor(private readonly dependencias: Lectura) {
    this.presentador = new PresentadorDeFormatos(dependencias.plantillas);
  }

  ejecutar(operador: Operador): Promise<FormatoDeChequeDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => this.presentador.presentar(await consultas.listar()));
  }
}

/** Un formato con sus medidas resueltas; si sus ajustes dejaron de ser válidos, sale como dañado y sin medidas. */
export class ObtenerFormatoDeCheque {
  private readonly presentador: PresentadorDeFormatos;

  constructor(private readonly dependencias: Lectura) {
    this.presentador = new PresentadorDeFormatos(dependencias.plantillas);
  }

  /** @throws RecursoNoEncontrado si no existe o no es de la cuenta. */
  ejecutar(operador: Operador, formatoId: string): Promise<FormatoDeChequeDetalleDto> {
    const { unidadDeTrabajo, consultas, plantillas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const guardado = await consultas.obtener(formatoId);
      const formato = await this.presentador.presentarUno(guardado);
      const base = await versionDeLaBase(plantillas, { clave: guardado.base, numero: guardado.versionDeBase });
      try {
        return { ...formato, resuelto: resolverFormato(base.formato, guardado.ajustes), danado: false };
      } catch (error) {
        if (!(error instanceof FormatoDeChequeInvalido)) throw error;
        return { ...formato, resuelto: null, danado: true };
      }
    });
  }
}

/** Las bases que la cuenta puede elegir: la última versión de cada una, si está activa, sin autor ni uso (S-10). */
export class ListarPlantillasDeCheque {
  constructor(private readonly dependencias: Pick<DependenciasDeFormatosDeCheque, 'unidadDeTrabajo' | 'plantillas'>) {}

  ejecutar(operador: Operador): Promise<PlantillaParaLaCuentaDto[]> {
    const { unidadDeTrabajo, plantillas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ultimas = await plantillas.ultimasVersiones();
      return ultimas.filter((version) => version.activa).map(paraLaCuenta);
    });
  }
}
