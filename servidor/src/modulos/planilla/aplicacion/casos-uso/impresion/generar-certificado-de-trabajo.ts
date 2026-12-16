import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { CertificadoDeRelacionVigente } from '../../../dominio/errores-de-impresion.js';
import type { PedidoDelCertificado } from '../../dto/certificado.dto.js';
import type { ArchivoGenerado } from '../../dto/impresion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { armarCertificado } from '../../impresion/certificado-de-trabajo.js';
import type {
  ConsultasDelCertificado,
  GeneradorDePdfDeCertificado,
  IdentidadDeLaEmpresa,
} from '../../puertos/puertos-de-impresion.js';
import { exigirMontosParaImprimir } from './dependencias-de-impresion.js';

export interface DependenciasDelCertificado {
  unidadDeTrabajo: UnidadDeTrabajo;
  certificados: ConsultasDelCertificado;
  empresa: IdentidadDeLaEmpresa;
  generador: GeneradorDePdfDeCertificado;
  auditoria: Auditoria;
}

export interface SolicitudDeCertificado {
  relacionId: string;
  vista: VistaDeMontos;
  pedido: PedidoDelCertificado;
}

export class GenerarCertificadoDeTrabajo {
  constructor(private readonly dependencias: DependenciasDelCertificado) {}

  /**
   * El certificado de trabajo de una relación terminada (CT art. 87), en un PDF: fechas, clase de trabajo y salario
   * ordinario y extraordinario del último período de pago; eficiencia, conducta y causa solo si se piden. Se dibuja al
   * pedirlo, no se guarda. Cada impresión deja una entrada de auditoría (`planilla.certificados-de-trabajo`) con quién la
   * hizo, cuándo y qué apartados opcionales llevaba; los textos de eficiencia y conducta no se guardan. Es obligación en toda terminación, aunque la empresa no use el finiquito de Arrancar.
   * @throws MontosSinPermiso, RecursoNoEncontrado, CertificadoDeRelacionVigente
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeCertificado): Promise<ArchivoGenerado> {
    exigirMontosParaImprimir(solicitud.vista);
    const datos = await this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const relacion = await this.dependencias.certificados.datos(solicitud.relacionId);
      if (relacion === null) throw new RecursoNoEncontrado('La relación laboral');
      if (relacion.fechaDeFin === null) throw new CertificadoDeRelacionVigente();
      await this.dejarRastro(solicitud);
      return {
        empresa: await this.dependencias.empresa.datos(operador),
        trabajador: relacion.trabajador,
        certificado: armarCertificado(relacion, solicitud.pedido),
      };
    });
    const contenido = await this.dependencias.generador.generar(datos);
    const codigo = datos.trabajador.codigo.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40);
    return { nombre: `certificado-de-trabajo-${codigo}.pdf`, contenido };
  }

  /** Solo qué apartados opcionales llevó; los textos son de la persona y no se guardan. */
  private dejarRastro({ relacionId, pedido }: SolicitudDeCertificado): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: 'planilla.certificados-de-trabajo',
      registroId: relacionId,
      accion: 'imprimir',
      anterior: {
        eficiencia: (pedido.eficiencia ?? '') !== '',
        conducta: (pedido.conducta ?? '') !== '',
        causa: pedido.causa === true,
      },
    });
  }
}
