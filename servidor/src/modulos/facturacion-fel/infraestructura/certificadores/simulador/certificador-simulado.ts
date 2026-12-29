import type { ClienteHttpSaliente } from '../../../../core/compartido/aplicacion/cliente-http-saliente.js';
import type { AccesoFel } from '../../../aplicacion/puertos/certificador-fel.js';
import { TIPOS_DE_DTE_EMITIBLES } from '../../../dominio/catalogo-de-la-sat/tipos-de-dte.js';
import { CertificadorBase, type Contenido, type OperacionFel, type Pedido } from '../certificador-base.js';
import type { RespuestaLeida } from '../clasificacion.js';
import { pdfDePractica } from './pdf-de-practica.js';
import { TransporteSimulado, type RespuestaSimulada } from './transporte-simulado.js';

/** `.invalid` está reservado: no existe en ninguna red (RFC 2606). */
const en = (ruta: string) => ({ host: 'simulador.invalid', ruta });
const rutas = (base: string): Record<OperacionFel, ReturnType<typeof en>> => ({
  emitir: en(`${base}/emitir`),
  consultar: en(`${base}/consultar`),
  anular: en(`${base}/anular`),
  probar: en(`${base}/probar`),
});

interface CuerpoSimulado {
  certificado?: { autorizacion?: string; serie?: string; numero?: string; xml?: string };
  error?: { codigo: string; mensaje: string };
  estado?: 'no_existe' | 'rechazado_por_la_sat';
}

/** El certificador de la empresa de práctica: sin red, sin credenciales y con la respuesta que se le pida. */
export class CertificadorSimulado extends CertificadorBase {
  readonly clave = 'simulador';
  readonly nombre = 'SIMULADOR';
  readonly credenciales = [];
  readonly capacidades = {
    consultaPorReferencia: true,
    informaAceptacion: true,
    consultaReceptor: false,
    pdf: true,
    alRepetirReferencia: 'devuelve_el_original',
    separaAmbientes: 'por_direccion',
    tiposDte: TIPOS_DE_DTE_EMITIBLES,
    aprobadoParaOperacion: false,
  } as const;
  protected readonly direcciones = { pruebas: rutas('/pruebas'), operacion: rutas('') };
  protected readonly rechazosConocidos = ['SIM-RECHAZO'];
  protected readonly codigosDeCredencial = ['SIM-CREDENCIAL'];

  private readonly simulado: TransporteSimulado;

  constructor(transporte: ClienteHttpSaliente = new TransporteSimulado()) {
    super(transporte);
    this.simulado = transporte as TransporteSimulado;
  }

  override descargarPdf(autorizacion: string): Promise<Uint8Array> {
    return Promise.resolve(pdfDePractica(autorizacion));
  }

  /** Lo que pasará en la próxima emisión de ese emisor. */
  elegirRespuesta(nitDelEmisor: string, respuesta: RespuestaSimulada): void {
    this.simulado.elegirRespuesta(nitDelEmisor, respuesta);
  }

  protected prepararCuerpo(pedido: Pedido, { nitDelEmisor }: AccesoFel): Contenido {
    const referencia = 'envio' in pedido ? pedido.envio.referencia : 'referencia' in pedido ? pedido.referencia : '';
    const xml = 'envio' in pedido ? pedido.envio.xml : '';
    const datos = { operacion: pedido.operacion, referencia, xml, nit: nitDelEmisor };
    return { cuerpo: Buffer.from(JSON.stringify(datos)) };
  }

  protected leerRespuesta(cuerpo: Buffer): RespuestaLeida | null {
    const { certificado, error, estado } = JSON.parse(cuerpo.toString()) as CuerpoSimulado;
    if (error) return { error };
    if (estado) return { estado };
    if (!certificado) return null;
    const { xml, ...datos } = certificado;
    return { certificado: { ...datos, xml: xml ? Buffer.from(xml, 'base64') : null } };
  }
}
