import {
  FallaDeSalida,
  type ClienteHttpSaliente,
  type PeticionSaliente,
  type RespuestaSaliente,
} from '../../../../core/compartido/aplicacion/cliente-http-saliente.js';
import { certificarDeMentira } from './certificacion-simulada.js';

/** Lo que se puede elegir que pase en la próxima emisión. */
export const RESPUESTAS_SIMULADAS = [
  'certifica',
  'rechaza',
  'tarda',
  'se_corta_despues_de_certificar',
  'se_corta_antes_de_certificar',
  'credencial_mala',
  'xml_distinto',
  'xml_ilegible',
  'rechazo_posterior_de_la_sat',
] as const;
export type RespuestaSimulada = (typeof RESPUESTAS_SIMULADAS)[number];

export interface PedidoSimulado {
  operacion: 'emitir' | 'consultar' | 'anular' | 'probar';
  referencia: string;
  xml: string;
  nit: string;
}

interface Guardado {
  cuerpo: object;
  rechazadoPorLaSat: boolean;
}

const contestar = (cuerpo: object): RespuestaSaliente => ({
  estado: 200,
  tipo: 'application/json',
  cuerpo: Buffer.from(JSON.stringify(cuerpo)),
  reintentarEnSegundos: null,
});

const cortar = (motivo: string): never => {
  throw new FallaDeSalida('incierta', motivo);
};

function certificado({ xml, referencia }: PedidoSimulado, elegida: RespuestaSimulada): Guardado {
  const hecho = certificarDeMentira(xml, referencia, elegida === 'xml_distinto');
  const archivo = elegida === 'xml_ilegible' ? '<no es xml' : hecho.xml;
  return {
    cuerpo: { certificado: { ...hecho, xml: Buffer.from(archivo).toString('base64') } },
    rechazadoPorLaSat: elegida === 'rechazo_posterior_de_la_sat',
  };
}

const NEGACIONES: Partial<Record<RespuestaSimulada, { codigo: string; mensaje: string }>> = {
  rechaza: { codigo: 'SIM-RECHAZO', mensaje: 'El simulador rechazó el documento.' },
  credencial_mala: { codigo: 'SIM-CREDENCIAL', mensaje: 'El simulador no reconoce la credencial.' },
};

/** No sale a la red: guarda en memoria lo que «certificó». */
export class TransporteSimulado implements ClienteHttpSaliente {
  private readonly certificados = new Map<string, Guardado>();
  private readonly proximas = new Map<string, RespuestaSimulada>();

  elegirRespuesta(nitDelEmisor: string, respuesta: RespuestaSimulada): void {
    this.proximas.set(nitDelEmisor, respuesta);
  }

  async enviar({ cuerpo }: PeticionSaliente): Promise<RespuestaSaliente> {
    const pedido = JSON.parse(cuerpo!.toString()) as PedidoSimulado;
    if (pedido.operacion === 'probar') return contestar({ certificado: {} });
    if (pedido.operacion === 'consultar') return this.consultar(pedido.referencia);
    if (pedido.operacion === 'anular') {
      return contestar({ certificado: { xml: Buffer.from(pedido.xml).toString('base64') } });
    }
    return this.emitir(pedido);
  }

  private consultar(referencia: string): RespuestaSaliente {
    const guardado = this.certificados.get(referencia);
    if (!guardado) return contestar({ estado: 'no_existe' });
    return contestar(guardado.rechazadoPorLaSat ? { estado: 'rechazado_por_la_sat' } : guardado.cuerpo);
  }

  /** La elegida vale una sola vez; repetir una referencia certificada devuelve el original. */
  private emitir(pedido: PedidoSimulado): RespuestaSaliente {
    const elegida = this.proximas.get(pedido.nit) ?? 'certifica';
    this.proximas.delete(pedido.nit);
    const anterior = this.certificados.get(pedido.referencia);
    if (anterior) return contestar(anterior.cuerpo);
    const error = NEGACIONES[elegida];
    if (error) return contestar({ error });
    if (elegida === 'tarda') return cortar('tiempo_vencido');
    if (elegida === 'se_corta_antes_de_certificar') return cortar('conexion_cortada');
    const nuevo = certificado(pedido, elegida);
    this.certificados.set(pedido.referencia, nuevo);
    if (elegida === 'se_corta_despues_de_certificar') return cortar('conexion_cortada');
    return contestar(nuevo.cuerpo);
  }
}
