import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../../../../core/compartido/dominio/fecha-local.js';
import type {
  DteCertificado,
  SolicitudResuelta,
} from '../../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { ReceptorDeLaVenta } from '../../../../dominio/receptor-de-factura.js';
import type { CertificacionGuardada } from '../../../puertos/puertos-de-certificaciones.js';
import type { DatosDeLaDevolucion } from '../../../puertos/puertos-de-tramites-fel.js';
import type { NotaAnotada } from '../nota-de-la-devolucion.js';
import type { DependenciasDeDevolverConCertificador } from './dependencias.js';

export interface NotaCertificada {
  operador: Operador;
  aviso: SolicitudResuelta & { dte: DteCertificado };
  datos: DatosDeLaDevolucion;
  clienteId: string;
  /** El de la factura, como salió en el XML de la nota: no el de la ficha. */
  receptor: ReceptorDeLaVenta;
  factura: CertificacionGuardada;
}

function anotarEnElLibro(
  { notas }: DependenciasDeDevolverConCertificador,
  { operador, aviso, datos, clienteId, receptor, factura }: NotaCertificada,
  fechaEmision: string,
) {
  return notas.registrarNota(operador, {
    ...{ tipoDte: datos.tipoDte, serie: aviso.serie!, numero: aviso.numero! },
    ...{ autorizacionFel: aviso.autorizacion!, fechaEmision, clienteId },
    receptor: { tipoDeIdentificacion: receptor.clase, nit: receptor.identificacion, nombre: receptor.nombre },
    documentoDeLaFacturaId: factura.documentoDeLibroId!,
    ivaDelDteCentavos: aviso.dte.ivaCentavos,
    lineas: datos.lineasDeLaNota,
    motivoDelMesDeclarado: aviso.motivoDelMesDeclarado,
  });
}

function certificar(
  { certificacionesDelCertificador }: DependenciasDeDevolverConCertificador,
  { operador, aviso, datos }: NotaCertificada,
  delLibro: { serie: string; numero: string; documentoId: string; fechaDeEmision: string },
): Promise<string> {
  const { dte, captura, certificadoEn } = aviso;
  const automatica = captura === 'automatica';
  return certificacionesDelCertificador.registrarDelCertificador({
    ...{ origen: 'devolucion', empresaId: operador.empresaId, solicitudId: aviso.solicitudId, captura },
    ...{ tipoDte: datos.tipoDte, verificacion: automatica ? 'verificado' : 'sin_verificar' },
    verificadoEn: automatica ? certificadoEn : null,
    ...{ autorizacion: aviso.autorizacion!, serie: delLibro.serie, numero: delLibro.numero },
    ...{ fechaDeEmision: delLibro.fechaDeEmision, documentoDeLibroId: delLibro.documentoId },
    ...{ emitidoEn: dte.emitidoEn, certificadoEn: certificadoEn!, nitDelEmisor: dte.nitDelEmisor },
    codigoDeEstablecimiento: Number(dte.codigoDeEstablecimiento),
    ...{ nitDelCertificador: aviso.nitDelCertificador!, nombreDelCertificador: aviso.nombreDelCertificador },
    xmlArchivoId: aviso.xmlArchivoId!,
  });
}

/** La nota que ya existe en la SAT: al libro (que da de alta el abono en la cartera) y como certificación. */
export async function anotarLaNotaCertificada(
  dependencias: DependenciasDeDevolverConCertificador,
  nota: NotaCertificada,
): Promise<NotaAnotada> {
  const fechaDeEmision = fechaLocalEn(nota.aviso.dte.emitidoEn, ZONA_HORARIA_POR_OMISION);
  const registrada = await anotarEnElLibro(dependencias, nota, fechaDeEmision);
  const { serie, numero, documentoId, avisos } = registrada;
  const certificacionId = await certificar(dependencias, nota, { serie, numero, documentoId, fechaDeEmision });
  const abono = await dependencias.documentos.buscarPorDocumentoDeLibro(documentoId, true);
  return { certificacionId, abonoId: abono!.id, avisos };
}
