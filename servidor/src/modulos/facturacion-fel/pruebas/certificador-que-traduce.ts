import type { DocumentoNeutral } from '../../core/contratos/facturacion-fel.contratos.js';
import type { AccesoFel } from '../aplicacion/puertos/certificador-fel.js';
import {
  CertificadorBase,
  type Contenido,
  type OperacionFel,
  type Pedido,
} from '../infraestructura/certificadores/certificador-base.js';
import type { RespuestaLeida } from '../infraestructura/certificadores/clasificacion.js';

const en = (ambiente: string) => {
  const destino = (ruta: OperacionFel) => ({ host: `${ambiente}.traductor.invalid`, ruta: `/${ruta}` });
  return {
    emitir: destino('emitir'),
    consultar: destino('consultar'),
    anular: destino('anular'),
    probar: destino('probar'),
  };
};

/** Solo de las pruebas: manda su propio formato en vez del XML, como haría un certificador que traduce. */
export class CertificadorQueTraduce extends CertificadorBase {
  readonly clave = 'traductor';
  readonly nombre = 'Traductor de prueba';
  readonly credenciales = [{ campo: 'llave', etiqueta: 'Llave', ayuda: 'Llave de prueba.', secreto: true }];
  readonly capacidades = {
    consultaPorReferencia: false,
    informaAceptacion: false,
    consultaReceptor: false,
    pdf: false,
    alRepetirReferencia: 'desconocido',
    separaAmbientes: 'por_direccion',
    tiposDte: ['FACT'],
    aprobadoParaOperacion: false,
  } as const;
  protected readonly direcciones = { pruebas: en('pruebas'), operacion: en('operacion') };
  protected readonly rechazosConocidos = ['R1'];
  protected readonly codigosDeCredencial = ['C1'];

  protected prepararCuerpo(pedido: Pedido, { credenciales }: AccesoFel): Contenido {
    const documento = 'envio' in pedido ? (pedido.envio.documento as DocumentoNeutral) : null;
    const nuc = documento && { tipo: documento.tipoDte, total: documento.totalCentavos };
    return { cabeceras: { authorization: credenciales.llave! }, cuerpo: Buffer.from(JSON.stringify({ nuc })) };
  }

  protected leerRespuesta(cuerpo: Buffer): RespuestaLeida | null {
    const datos = JSON.parse(cuerpo.toString()) as { uuid?: string; codigo?: string; texto?: string };
    if (datos.codigo) return { error: { codigo: datos.codigo, mensaje: datos.texto ?? '' } };
    return datos.uuid ? { certificado: { autorizacion: datos.uuid } } : null;
  }
}
