import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../../../core/compartido/dominio/fecha-local.js';
import type {
  DteCertificado,
  SolicitudResuelta,
} from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { RECURSO_DE_LIQUIDACIONES } from '../intereses/dependencias-de-intereses.js';
import type { NotaDeVentaGuardada } from '../../puertos/puertos-de-notas-de-venta.js';
import { RECURSO_DE_NOTAS_DE_VENTA, type DependenciasDeNotasDeVenta } from './dependencias.js';
import { lineaDelLibro } from './documento-de-la-nota.js';
import type { SituacionDeLaVenta } from './situacion.js';

interface NotaResuelta {
  aviso: SolicitudResuelta;
  nota: NotaDeVentaGuardada;
}

type NotaCertificada = NotaResuelta & {
  aviso: SolicitudResuelta & { dte: DteCertificado };
  situacion: Pick<SituacionDeLaVenta, 'venta' | 'detalle' | 'factura'>;
};

async function situacionDe(
  { ventas, porCertificar, certificaciones }: DependenciasDeNotasDeVenta,
  ventaId: string,
): Promise<NotaCertificada['situacion']> {
  const venta = (await ventas.leerVenta(ventaId))!;
  const factura = (await certificaciones.buscar(venta.certificacionId!))!;
  return { venta, factura, detalle: await porCertificar.leer(ventaId) };
}

/** Al libro, que da de alta el cargo (débito) o el abono (rebaja) en la cartera. */
function anotarEnElLibro(
  { libro }: DependenciasDeNotasDeVenta,
  operador: Operador,
  { aviso, nota, situacion, fechaEmision }: NotaCertificada & { fechaEmision: string },
) {
  const { receptor } = situacion.detalle;
  const { tipoDte, conceptoDeIngresoId, montoCentavos, motivo, lineaId } = nota;
  const interes = nota.interes !== null;
  return libro.registrarNota(operador, {
    ...{ tipoDte, serie: aviso.serie!, numero: aviso.numero! },
    ...{ autorizacionFel: aviso.autorizacion!, fechaEmision, clienteId: situacion.venta.clienteId! },
    receptor: { tipoDeIdentificacion: receptor.clase, nit: receptor.identificacion, nombre: receptor.nombre },
    documentoDeLaFacturaId: situacion.factura.documentoDeLibroId!,
    ivaDelDteCentavos: aviso.dte.ivaCentavos,
    lineas: [lineaDelLibro(situacion, { conceptoDeIngresoId, montoCentavos, motivo, interes, lineaId })],
    motivoDelMesDeclarado: aviso.motivoDelMesDeclarado,
  });
}

function certificar(
  { certificacionesDelCertificador }: DependenciasDeNotasDeVenta,
  operador: Operador,
  datos: NotaCertificada & { serie: string; numero: string; documentoId: string; fechaDeEmision: string },
): Promise<string> {
  const { aviso, nota, serie, numero, documentoId, fechaDeEmision } = datos;
  const { dte, captura, certificadoEn } = aviso;
  const automatica = captura === 'automatica';
  return certificacionesDelCertificador.registrarDelCertificador({
    ...{ origen: 'nota_de_venta', empresaId: operador.empresaId, solicitudId: aviso.solicitudId, captura },
    ...{ tipoDte: nota.tipoDte, verificacion: automatica ? 'verificado' : 'sin_verificar' },
    verificadoEn: automatica ? certificadoEn : null,
    ...{ autorizacion: aviso.autorizacion!, serie, numero, fechaDeEmision, documentoDeLibroId: documentoId },
    ...{ emitidoEn: dte.emitidoEn, certificadoEn: certificadoEn!, nitDelEmisor: dte.nitDelEmisor },
    codigoDeEstablecimiento: Number(dte.codigoDeEstablecimiento),
    ...{ nitDelCertificador: aviso.nitDelCertificador!, nombreDelCertificador: aviso.nombreDelCertificador },
    xmlArchivoId: aviso.xmlArchivoId!,
  });
}

/** La nota de débito del interés queda ligada: es el documento con que se cobra y no genera más. */
async function ligarElInteres(
  { intereses: { intereses, auditoria } }: DependenciasDeNotasDeVenta,
  nota: NotaDeVentaGuardada,
  { documentoId, hasta, clienteId }: { documentoId: string; hasta: string; clienteId: string },
): Promise<void> {
  if (!nota.interes) return;
  const fila = {
    ...nota.interes,
    ...{ clienteId, hasta, importeCentavos: nota.montoCentavos, motivo: null },
    ...{ documentoDeInteresId: documentoId, tipo: 'documentado' as const },
  };
  await intereses.registrar([fila]);
  await auditoria.registrar({
    ...{ recurso: RECURSO_DE_LIQUIDACIONES, registroId: documentoId, accion: 'confirmar' },
    anterior: { notaDeVentaId: nota.id, hasta, cargos: [fila] },
  });
}

/** Lo que la rebaja deja a favor de una venta pagada con saldo marcado conserva la marca. */
async function loQueHeredaLaRebaja(
  { consultasDeDocumentos, saldoMarcado }: DependenciasDeNotasDeVenta,
  { nota }: NotaCertificada,
  abonoId: string,
): Promise<string> {
  if (nota.clase !== 'rebaja') return '0';
  const libre = (await consultasDeDocumentos.buscar(abonoId))?.saldoCentavos ?? 0;
  return deCentavos(Math.min(libre, await saldoMarcado.marcadoDeLaVenta(nota.ventaId)));
}

async function certificada(
  dependencias: DependenciasDeNotasDeVenta,
  operador: Operador,
  datos: NotaCertificada,
): Promise<void> {
  const fechaDeEmision = fechaLocalEn(datos.aviso.dte.emitidoEn, ZONA_HORARIA_POR_OMISION);
  const registrada = await anotarEnElLibro(dependencias, operador, { ...datos, fechaEmision: fechaDeEmision });
  const { serie, numero, documentoId } = registrada;
  const deLibro = { serie, numero, documentoId, fechaDeEmision };
  const certificacionId = await certificar(dependencias, operador, { ...datos, ...deLibro });
  const deCartera = (await dependencias.documentos.buscarPorDocumentoDeLibro(documentoId, true))!;
  const clienteId = datos.situacion.venta.clienteId!;
  await ligarElInteres(dependencias, datos.nota, { documentoId: deCartera.id, hasta: fechaDeEmision, clienteId });
  const saldoHeredado = await loQueHeredaLaRebaja(dependencias, datos, deCartera.id);
  const hecha = { estado: 'hecha' as const, certificacionId, documentoId: deCartera.id, saldoHeredado };
  await dependencias.notas.anotar(datos.nota.id, hecha);
}

/** Rechazada, nada cambia; certificada, la nota ya existe en la SAT y se anota en el libro y en la cartera. */
export async function anotarLaNotaDeVenta(
  dependencias: DependenciasDeNotasDeVenta,
  operador: Operador,
  { aviso, nota }: NotaResuelta,
): Promise<void> {
  if (aviso.resultado === 'rechazada') {
    await dependencias.notas.anotar(nota.id, { estado: 'rechazada', rechazo: aviso.motivoDeRechazo });
    await dependencias.auditoria.registrar({
      ...{ recurso: RECURSO_DE_NOTAS_DE_VENTA, registroId: nota.id, accion: 'corregir', motivo: nota.motivo },
      anterior: { estado: 'en_tramite', rechazo: aviso.motivoDeRechazo },
    });
    return;
  }
  const situacion = await situacionDe(dependencias, nota.ventaId);
  await certificada(dependencias, operador, { aviso: { ...aviso, dte: aviso.dte! }, nota, situacion });
}
