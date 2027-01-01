import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type DecisionDeNota = 'mantener' | 'volver_a_cobrar' | 'sin_efecto';

/** Una nota de la venta que la SAT rechazó después de certificada. */
export interface NotaRechazada {
  id: string;
  origen: 'nota_de_venta' | 'devolucion';
  debito: boolean;
  documento: string;
  total: string;
  /** Su mes ya se declaró y sigue rebajando el IVA hasta que alguien decida. */
  faltaConfirmarElMes: boolean;
  decision: DecisionDeNota | null;
  /** Lo que quien mira puede decidir ahora. */
  decisiones: DecisionDeNota[];
  puedeEmitirOtra: boolean;
  enTramite: boolean;
  errorDeLaNueva: string | null;
  reemplazadaPor: string | null;
  /** Lo que hay que revisar a mano (una retención que no se pudo reajustar, un mes declarado). */
  avisos: string[];
}

export interface DecisionEscrita {
  decision: DecisionDeNota;
  motivo: string;
}

const ventaDe = (ventaId: string) => `/cuentas-por-cobrar/ventas/${ventaId}`;
const rutaDe = (ventaId: string, { origen, id }: NotaRechazada) =>
  `${ventaDe(ventaId)}/${origen === 'devolucion' ? 'devoluciones-rechazadas' : 'notas-rechazadas'}/${id}`;

export class ApiNotasRechazadas {
  constructor(private readonly http: ClienteHttp) {}

  deLaVenta(ventaId: string) {
    return this.http.obtener<NotaRechazada[]>(`${ventaDe(ventaId)}/notas-rechazadas`);
  }

  decidir(ventaId: string, nota: NotaRechazada, datos: DecisionEscrita & { autorizacionId?: string }) {
    return this.http.crear<void>(`${rutaDe(ventaId, nota)}/decidir`, datos);
  }

  emitirOtra(ventaId: string, nota: NotaRechazada) {
    return this.http.crear<void>(`${rutaDe(ventaId, nota)}/emitir`, {});
  }
}

export const apiNotasRechazadas = new ApiNotasRechazadas(clienteHttp);
