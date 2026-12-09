import { computed, ref, type Ref } from 'vue';
import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import { ArrastreDeCampo, type EstadoDeArrastre } from './arrastre-de-campo';
import type { Capa } from './capas-del-formato';
import { cajasDelEditor, capaDelLugar, fantasmasDelEditor } from './geometria-del-editor';
import { HistorialDelFormato } from './historial-del-formato';
import { camposEncimados, camposFueraDelPapel, ladosFueraDelPapel } from './limites-del-papel';
import { conLugarUsado, conPropiedad, lugaresDelEditor, type PropiedadesDelCampo } from './lugares-del-editor';
import {
  anuncioDeMovimiento,
  cambiarAncho,
  moverCampo,
  ponerMedida,
  usarMedidaDeAbajo,
  type MedidaDelCampo,
} from './movimiento-de-campos';
import type { AccionDeTecla } from './teclas-del-editor';
import { anuncioDeAncho, conAvisoDeBorde, NOMBRE_DE_LA_CAPA_DE_ABAJO, NOMBRE_DE_MEDIDA } from './textos-del-editor';

/** Un espacio de ancho cero: cambia el texto sin que se vea ni se lea. */
const MARCA_INVISIBLE = String.fromCodePoint(0x200b);

export interface OpcionesDelEditor {
  /** El formato que se edita (el `v-model` del editor). */
  formato: Ref<FormatoDeCheque>;
  capa: () => Capa;
  /** El formato de la capa de abajo (para el fantasma y «Usar el de…»); `null` en la base. */
  deAbajo: () => FormatoDeCheque | null;
  soloLectura: () => boolean;
}

/**
 * Todo lo que el editor visual hace: qué campo está elegido, mover, estirar, escribir medidas, deshacer y lo que se
 * anuncia al lector de pantalla. Cada cambio pasa por el historial; un arrastre completo es un solo paso. Las
 * propiedades de solo lectura se leen en la plantilla como `editor.cajas`: cada una depende de lo que lee.
 */
export class EditorDeFormato {
  readonly escala = ref(1);
  private readonly elegida: Ref<string>;
  private readonly textoAnunciado = ref('');
  private alterno = false;
  private readonly historial: HistorialDelFormato;
  readonly arrastre: ArrastreDeCampo;
  private readonly losLugares = computed(() => lugaresDelEditor(this.opciones.formato.value));

  constructor(private readonly opciones: OpcionesDelEditor) {
    this.historial = new HistorialDelFormato(opciones.formato);
    this.elegida = ref(this.losLugares.value.find((lugar) => lugar.usado)?.clave ?? '');
    this.arrastre = new ArrastreDeCampo({
      formatoActual: () => this.historial.presente,
      escala: () => this.escala.value,
      alPrevisualizar: (formato) => this.historial.previsualizar(formato),
      alTerminar: (formato) => this.historial.soltar(formato),
    });
  }

  get lugares() {
    return this.losLugares.value;
  }

  /** El lugar elegido (si ya no existe, por ejemplo al cambiar el modo de la fecha, el primero). */
  get lugar() {
    return this.losLugares.value.find((l) => l.clave === this.elegida.value) ?? this.losLugares.value[0]!;
  }

  get anuncio(): string {
    return this.textoAnunciado.value;
  }

  get cajas() {
    return cajasDelEditor(this.opciones.formato.value);
  }

  get fantasmas() {
    return fantasmasDelEditor(this.opciones.formato.value, this.opciones.deAbajo());
  }

  /** De qué capa sale la posición de cada lugar. */
  get capas(): Record<string, Capa> {
    const { formato, capa, deAbajo } = this.opciones;
    const formatos = { formato: formato.value, deAbajo: deAbajo() };
    return Object.fromEntries(this.lugares.map((l) => [l.clave, capaDelLugar(capa(), formatos, l.clave)]));
  }

  get fueraDelPapel() {
    return camposFueraDelPapel(this.opciones.formato.value);
  }

  get encimados() {
    return camposEncimados(this.opciones.formato.value);
  }

  get ladosFuera() {
    return ladosFueraDelPapel(this.opciones.formato.value, this.lugar.clave);
  }

  /** Lo que se dibuja junto al cursor mientras se arrastra; `null` si no se arrastra. */
  get arrastrando(): EstadoDeArrastre | null {
    return this.arrastre.estado.value;
  }

  /** La vista avisa cuánto achicó o agrandó el papel: de eso depende cuántos milímetros es un píxel. */
  ponerEscala(valor: number): void {
    this.escala.value = valor;
  }

  get soloLectura(): boolean {
    return this.opciones.soloLectura();
  }

  get puedeDeshacer(): boolean {
    return this.historial.puedeDeshacer && !this.soloLectura;
  }

  get puedeRehacer(): boolean {
    return this.historial.puedeRehacer && !this.soloLectura;
  }

  elegir(clave: string): void {
    this.elegida.value = clave;
  }

  /** Lo que lee el lector de pantalla. Con el mismo texto no repetiría: un carácter invisible que alterna lo fuerza. */
  anunciar(texto: string): void {
    this.alterno = !this.alterno;
    this.textoAnunciado.value = this.alterno ? `${texto}${MARCA_INVISIBLE}` : texto;
  }

  /** Mueve el campo elegido (flechas y cruz del celular); se detiene en el borde del papel. */
  mover(dxMm: number, dyMm: number): void {
    if (!this.puedeEditarElLugar()) return;
    const { clave, etiqueta } = this.lugar;
    const cambio = this.historial.aplicar(moverCampo(this.historial.presente, clave, { dxMm, dyMm }), clave);
    this.anunciar(conAvisoDeBorde(anuncioDeMovimiento(etiqueta, this.historial.presente, clave), cambio));
  }

  estirar(dMm: number): void {
    if (!this.puedeEditarElLugar()) return;
    const { clave, etiqueta } = this.lugar;
    const cambio = this.historial.aplicar(cambiarAncho(this.historial.presente, clave, dMm), `${clave}:ancho`);
    this.anunciar(conAvisoDeBorde(anuncioDeAncho(etiqueta, this.historial.presente, clave), cambio));
  }

  /** Una medida escrita en el panel: a un decimal y sin toparla (si se sale del papel, el campo se marca). */
  escribirMedida(medida: MedidaDelCampo, valor: number): void {
    if (this.soloLectura) return;
    const { clave } = this.lugar;
    this.historial.aplicar(ponerMedida(this.historial.presente, clave, { medida, valor }), `${clave}:${medida}`);
  }

  /** «Usar el de la base» o «el de la cuenta»: quita el ajuste de esa medida. */
  usarDeAbajo(medida: MedidaDelCampo): void {
    const abajo = this.opciones.deAbajo();
    if (!abajo || this.soloLectura) return;
    const { clave, etiqueta } = this.lugar;
    this.historial.aplicar(usarMedidaDeAbajo(this.historial.presente, abajo, { clave, medida }));
    const deLaCapa = NOMBRE_DE_LA_CAPA_DE_ABAJO[this.opciones.capa()];
    this.anunciar(`${etiqueta}: ${NOMBRE_DE_MEDIDA[medida].toLowerCase()} vuelve a la de ${deLaCapa}`);
  }

  /** Empezar o dejar de usar el lugar elegido (los opcionales). */
  usar(usarlo: boolean): void {
    if (this.soloLectura) return;
    this.historial.aplicar(conLugarUsado(this.historial.presente, this.lugar.clave, usarlo));
    this.anunciar(`${this.lugar.etiqueta}: ${usarlo ? 'ahora se usa' : 'ya no se usa'}`);
  }

  cambiarPropiedad(cambios: Partial<PropiedadesDelCampo>): void {
    if (this.soloLectura) return;
    const { clave } = this.lugar;
    this.historial.aplicar(conPropiedad(this.historial.presente, clave, cambios), `${clave}:propiedad`);
  }

  deshacer(): void {
    if (!this.puedeDeshacer) return;
    this.historial.deshacer();
    this.anunciar('Se deshizo el último cambio');
  }

  rehacer(): void {
    if (!this.puedeRehacer) return;
    this.historial.rehacer();
    this.anunciar('Se rehizo el cambio');
  }

  /** Al guardar o cerrar: el historial parte de lo de ahora. */
  vaciarHistorial(): void {
    this.historial.vaciar();
  }

  /** Hace lo que pide la tecla; `false` si la resuelve la vista (el foco). */
  ejecutar(accion: AccionDeTecla): boolean {
    const hechas: Record<string, () => void> = {
      mover: () => accion.tipo === 'mover' && this.mover(accion.dxMm, accion.dyMm),
      ancho: () => accion.tipo === 'ancho' && this.estirar(accion.dMm),
      deshacer: () => this.deshacer(),
      rehacer: () => this.rehacer(),
      cancelarArrastre: () => this.cancelarArrastre(),
    };
    const hacer = hechas[accion.tipo];
    hacer?.();
    return hacer !== undefined;
  }

  private cancelarArrastre(): void {
    this.arrastre.cancelar();
    this.anunciar('Se canceló el movimiento');
  }

  private puedeEditarElLugar(): boolean {
    return !this.soloLectura && this.lugar.usado;
  }
}

export const usarEditorDeFormato = (opciones: OpcionesDelEditor): EditorDeFormato => new EditorDeFormato(opciones);
