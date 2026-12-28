/**
 * La clave de idempotencia de la venta en curso y lo que se sabe de ella. Cambia con el contenido mientras cada envío
 * tenga respuesta; si de uno no se supo si quedó guardado, se conserva aunque cambie lo cobrado, hasta que la venta se
 * confirme, se rechace con claridad o se diga que es otra: así queda una sola. Sin Vue.
 */
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { AccionAAutorizar } from '../servicios/autorizaciones.api';
import type { Venta, VentaPedida } from '../servicios/ventas.api';
import type { VencidoAutorizado } from './autorizacion-de-vencido';
import { esRechazoDefinitivo } from './pagos-en-caja/clave-de-idempotencia';
import type { AlmacenDeVentaPendiente, VentaPendiente } from './venta-pendiente';

export interface Intento {
  clave: string;
  contenido: string;
  autorizaciones: Partial<Record<AccionAAutorizar, string>>;
  vencido: VencidoAutorizado | null;
}

/** Lo que el servidor dice de la venta que ya estaba guardada con la clave. */
export interface VentaYaGuardada {
  ventaId: string;
  numero: string;
  total: string;
}

const nuevoIntento = (clave: string, contenido: string): Intento => ({
  clave,
  contenido,
  autorizaciones: {},
  vencido: null,
});

function ventaYaGuardada(error: unknown): VentaYaGuardada | null {
  if (!(error instanceof ErrorApi) || error.codigo !== 'clave_de_idempotencia_reutilizada') return null;
  const detalles = error.detalles as Partial<VentaYaGuardada> | undefined;
  return detalles?.ventaId ? (detalles as VentaYaGuardada) : null;
}

/** En un reintento, lo que el servidor rechaza antes de mirar la clave no dice si el primer envío entró. */
function noSeSabe(error: unknown, esReintento: boolean): boolean {
  if (!esRechazoDefinitivo(error, { esReintento })) return true;
  return esReintento && error instanceof ErrorApi && sinBuscarLaClave(error);
}

/** El servidor revisa la solicitud y la caja antes de buscar la venta por su clave. */
const sinBuscarLaClave = ({ estado, codigo }: ErrorApi): boolean =>
  estado === 404 || codigo === 'validacion' || codigo === 'caja_inactiva';

export class IntentoDeVenta {
  actual: Intento | null = null;
  enDuda = false;
  yaGuardada: VentaYaGuardada | null = null;
  private conservada = false;
  private enviada: VentaPendiente | null = null;

  constructor(private readonly almacen?: AlmacenDeVentaPendiente) {
    this.recuperar();
  }

  get pendiente(): VentaPendiente | null {
    return this.enDuda ? this.enviada : null;
  }

  /** La venta se busca por su caja: mientras se conserve la clave, la caja es la del envío. */
  cajaId(elegida: string): string {
    return this.conservada ? (this.enviada?.cuerpo.cajaId ?? elegida) : elegida;
  }

  para(contenido: string): Intento {
    if (this.actual?.contenido === contenido) return this.actual;
    const clave = this.conservada && this.actual ? this.actual.clave : crypto.randomUUID();
    this.actual = nuevoIntento(clave, contenido);
    return this.actual;
  }

  /** Se anota antes de enviar: recargar a medio camino también deja la duda. */
  async enviar(pendiente: VentaPendiente, mandar: (cuerpo: VentaPedida) => Promise<Venta>): Promise<Venta> {
    const esReintento = this.conservada;
    this.enviada = pendiente;
    this.almacen?.guardar(pendiente);
    try {
      const venta = await mandar(pendiente.cuerpo);
      this.confirmar();
      return venta;
    } catch (error) {
      this.anotar(error, esReintento);
      throw error;
    }
  }

  /** Quedó guardada: no hay nada que comprobar después de recargar. */
  private confirmar(): void {
    this.almacen?.borrar();
    this.conservada = this.enDuda = false;
    this.yaGuardada = null;
  }

  /** La venta que ya estaba se vio, o es otra: la próxima lleva clave nueva. */
  soltar(): void {
    this.almacen?.borrar();
    this.reiniciar();
  }

  /** Olvida lo que hay en memoria (otra persona u otra venta) y toma lo que esté sin confirmar de quien sigue. */
  olvidar(): void {
    this.reiniciar();
    this.recuperar();
  }

  private reiniciar(): void {
    this.actual = this.enviada = this.yaGuardada = null;
    this.conservada = this.enDuda = false;
  }

  private recuperar(): void {
    const pendiente = this.almacen?.leer();
    if (!pendiente) return;
    this.enviada = pendiente;
    this.actual = nuevoIntento(pendiente.cuerpo.claveDeIdempotencia, '');
    this.conservada = this.enDuda = true;
  }

  private anotar(error: unknown, esReintento: boolean): void {
    this.yaGuardada = ventaYaGuardada(error);
    this.enDuda = !!this.yaGuardada || noSeSabe(error, esReintento);
    // Un rechazo claro: el servidor no tiene nada guardado, así que la caja se puede volver a elegir.
    this.conservada = this.enDuda;
    if (!this.enDuda) this.almacen?.borrar();
  }
}
