import { ref, watch, type Ref } from 'vue';
import { apiCastigos } from '../../servicios/castigos.api';
import type { PropuestaDeCastigo } from '../../servicios/tipos-de-castigos';
import { fechaDeHoy } from '../reglas-de-acciones';
import { montoParaProponer, type EdicionDeCastigo, type Revision } from './edicion-de-castigo';

export const ESPERA_SIN_CAMBIOS_MS = 400;

interface Escrito {
  monto: string;
  fecha: string;
}

const claveDe = ({ monto, fecha }: Escrito): string => `${monto}|${fecha}`;

/** Pide la propuesta tras una pausa sin cambios; de las respuestas solo vale la del último pedido. */
class SeguimientoDeLaPropuesta {
  readonly revision = ref<Revision>('al_dia');
  private turno = 0;
  private espera: ReturnType<typeof setTimeout> | undefined;
  /** Lo último pedido que sí se puede castigar y lo que responde la propuesta que se ve. */
  private monto = '';
  private mostrada = '';

  constructor(private readonly propuesta: Ref<PropuestaDeCastigo | null>) {}

  cambiar(edicion: EdicionDeCastigo): void {
    const actual = this.propuesta.value;
    if (!actual) return;
    this.monto = montoParaProponer(edicion.monto, actual.saldo) ?? this.monto;
    const escrito = { monto: this.monto, fecha: edicion.fecha };
    clearTimeout(this.espera);
    const este = ++this.turno;
    if (escrito.fecha > fechaDeHoy() || claveDe(escrito) === this.mostrada) {
      this.revision.value = 'al_dia';
      return;
    }
    this.revision.value = 'revisando';
    this.espera = setTimeout(() => void this.pedir(este, actual.cargoId, escrito), ESPERA_SIN_CAMBIOS_MS);
  }

  /** La propuesta recién traída es por todo lo que se debe y con la fecha de hoy. */
  reiniciar(saldo: string): void {
    clearTimeout(this.espera);
    this.turno += 1;
    this.monto = saldo;
    this.mostrada = claveDe({ monto: saldo, fecha: '' });
    this.revision.value = 'al_dia';
  }

  private async pedir(este: number, cargoId: string, escrito: Escrito): Promise<void> {
    try {
      const nueva = await apiCastigos.proponer(cargoId, escrito);
      if (este !== this.turno) return;
      this.propuesta.value = nueva;
      this.mostrada = claveDe(escrito);
      this.revision.value = 'al_dia';
    } catch {
      // Se puede castigar igual: el servidor vuelve a comprobar la fecha y copia el régimen.
      if (este !== this.turno) return;
      this.mostrada = '';
      this.revision.value = 'fallida';
    }
  }
}

/** La fecha mínima depende del monto y el aviso de ISR, de la fecha: al cambiar cualquiera se pide otra vez. */
export function seguirLaPropuesta(edicion: Ref<EdicionDeCastigo>, propuesta: Ref<PropuestaDeCastigo | null>) {
  const seguimiento = new SeguimientoDeLaPropuesta(propuesta);
  watch([() => edicion.value.monto, () => edicion.value.fecha], () => seguimiento.cambiar(edicion.value));
  return seguimiento;
}
