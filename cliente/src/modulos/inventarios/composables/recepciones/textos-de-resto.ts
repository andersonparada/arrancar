import type { CausaDeRestoSuelta } from '../../servicios/restos.api';

export const CAUSAS_DE_RESTO: Record<CausaDeRestoSuelta, { etiqueta: string; ayuda: string }> = {
  gasto: { etiqueta: 'Es un gasto', ayuda: 'Ese monto no era mercadería: pasa al gasto.' },
  saldos_iniciales: {
    etiqueta: 'Ya está en los saldos iniciales',
    ayuda: 'Su costo ya está contado y no va al gasto.',
  },
  sin_soporte: {
    etiqueta: 'No llegará y no habrá nota',
    ayuda:
      'Queda como faltante sin documento que lo respalde. Avise a su contador para que revise el gasto y el crédito fiscal.',
  },
};

export const ES_COSTO = {
  etiqueta: 'Es costo de lo recibido',
  ayuda: 'Si se perdió como merma normal, repártalo como costo adicional entre lo que sí llegó.',
};

export const AYUDA_DE_NOTA_QUE_CUBRE =
  'La nota cubre lo que no llegó: sale de lo pendiente de la factura y de la nota, sin cambiar el costo de lo recibido.';

export type CoberturaDeNota = 'nunca_llego' | 'devolvi' | 'bajo_precio' | 'bajo_flete' | 'no_es_mercaderia';

export const COBERTURAS: Record<CoberturaDeNota, { etiqueta: string; ayuda: string }> = {
  nunca_llego: { etiqueta: 'Nunca llegó', ayuda: 'La nota es por mercadería facturada que no le entregaron.' },
  devolvi: { etiqueta: 'Devolví mercadería', ayuda: 'Sale de la bodega al costo con que entró.' },
  bajo_flete: {
    etiqueta: 'Bajó el flete',
    ayuda: 'Se resta de la mercadería que recibió ese flete o costo adicional.',
  },
  bajo_precio: { etiqueta: 'Bajó el precio', ayuda: 'Baja el costo de lo recibido, sin mover existencias.' },
  no_es_mercaderia: { etiqueta: 'No es de mercadería', ayuda: 'Se aparta de la bandeja.' },
};
