import { shallowRef, watch, type Ref, type ShallowRef } from 'vue';
import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import { copiaDelFormato } from './ajustes-de-formato';
import {
  crearHistorial,
  deshacer,
  puedeDeshacer,
  puedeRehacer,
  rehacer,
  registrarCambio,
  vaciarHistorial,
  type Historial,
} from './historial-de-edicion';

const sonIguales = (a: FormatoDeCheque, b: FormatoDeCheque): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * El formato que se edita y su historial de deshacer y rehacer. El historial guarda copias que nadie más toca; el
 * `formato` del formulario es otra copia que se reemplaza en cada paso. Lo que otra parte del formulario cambia en el
 * lugar (papel, calibración, comprobante) se anota como un paso más al detectarlo.
 */
export class HistorialDelFormato {
  private readonly historial: ShallowRef<Historial<FormatoDeCheque>>;
  private moviendo = false;

  constructor(private readonly formato: Ref<FormatoDeCheque>) {
    this.historial = shallowRef(crearHistorial(copiaDelFormato(formato.value)));
    watch(formato, () => this.sincronizar(), { deep: true });
  }

  /** El último paso confirmado (una copia que nadie modifica). */
  get presente(): FormatoDeCheque {
    return this.historial.value.presente;
  }

  get puedeDeshacer(): boolean {
    return puedeDeshacer(this.historial.value);
  }

  get puedeRehacer(): boolean {
    return puedeRehacer(this.historial.value);
  }

  /** Un cambio hecho por el editor. `false` si no cambió nada (por ejemplo, ya estaba en el borde). */
  aplicar(nuevo: FormatoDeCheque, clave?: string): boolean {
    if (sonIguales(nuevo, this.presente)) return false;
    this.anotar(nuevo, clave);
    this.formato.value = copiaDelFormato(nuevo);
    return true;
  }

  deshacer(): void {
    this.volverA(deshacer(this.historial.value));
  }

  rehacer(): void {
    this.volverA(rehacer(this.historial.value));
  }

  /** Al guardar o cerrar: lo de ahora es el punto de partida. */
  vaciar(): void {
    this.historial.value = vaciarHistorial(this.historial.value);
  }

  /** Durante un arrastre solo se ve la vista previa; el paso se anota al soltar. */
  previsualizar(nuevo: FormatoDeCheque): void {
    this.moviendo = true;
    this.formato.value = copiaDelFormato(nuevo);
  }

  /** Se soltó (`nuevo`: un solo paso) o se canceló (`null`: todo vuelve a como estaba). */
  soltar(nuevo: FormatoDeCheque | null): void {
    if (nuevo && !sonIguales(nuevo, this.presente)) this.anotar(nuevo);
    this.moviendo = false;
    this.formato.value = copiaDelFormato(this.presente);
  }

  private anotar(nuevo: FormatoDeCheque, clave?: string): void {
    this.historial.value = registrarCambio(this.historial.value, copiaDelFormato(nuevo), {
      clave,
      instante: Date.now(),
    });
  }

  /** Lo que se cambió en el lugar desde afuera del editor entra al historial como un paso. */
  private sincronizar(): void {
    if (!this.moviendo && !sonIguales(this.formato.value, this.presente)) this.anotar(this.formato.value, 'formulario');
  }

  private volverA(estado: Historial<FormatoDeCheque>): void {
    this.historial.value = estado;
    this.formato.value = copiaDelFormato(estado.presente);
  }
}
