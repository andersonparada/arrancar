import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Animal } from '../../../dominio/animal.js';
import type { AnulacionDeRegistro } from '../../../dominio/anulacion-de-registro.js';
import { avisosFiscalesDeBaja } from '../../../dominio/avisos-fiscales-de-baja.js';
import { Baja, type DatosDeBaja } from '../../../dominio/baja.js';
import { AnimalDadoDeBaja } from '../../../dominio/errores-de-lotes.js';
import { BajaAnteriorAUnMovimiento, DevolucionSoloDeGanadoAjeno } from '../../../dominio/errores-de-salidas.js';
import { BajaAnulada, BajaRegistrada } from '../../../dominio/eventos-de-salidas.js';
import { soporteDeBaja } from '../../../dominio/soporte-de-baja.js';
import { TIPOS_CON_RETIRO_DE_CARNE, type CausaDeBaja, type TipoDeBaja } from '../../../dominio/tipos-de-salida.js';
import { exigirDentroDeLaVida } from '../../../dominio/vida-del-animal.js';
import type { AvisoDeSalida } from '../../dto/compra.dto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { AutorizadorDeRetiroDeCarne } from './autorizador-de-retiro-de-carne.js';
import type { DependenciasDeBajas } from './dependencias-de-bajas.js';
import { SalidasDeLote } from './salidas-de-lote.js';

/** Lo que se pide para sacar a un animal del hato, sea una venta o cualquier otra baja. */
export interface SalidaPedida {
  animalId: string;
  fecha: string;
  tipo: TipoDeBaja;
  ventaId: string | null;
  causa: CausaDeBaja | null;
  detalleDeCausa: string | null;
  pesoKg: string | null;
  observaciones: string | null;
  forzarRetiro: { motivo: string } | null;
}

/** La baja creada y lo que conviene avisar de ella. */
export interface SalidaRegistrada {
  baja: Baja;
  avisos: AvisoDeSalida[];
}

const datosDeBaja = (salida: SalidaPedida): DatosDeBaja => ({
  animalId: salida.animalId,
  loteId: null,
  cabezas: 1,
  categoria: null,
  fecha: salida.fecha,
  tipo: salida.tipo,
  ventaId: salida.ventaId,
  causa: salida.causa,
  detalleDeCausa: salida.detalleDeCausa,
  pesoKg: salida.pesoKg,
  observaciones: salida.observaciones,
});

/**
 * Saca a un animal del hato (la baja de verdad) y lo devuelve al anularla: lo comparten la venta y las demás bajas.
 * Corre dentro de la unidad de trabajo del llamador, que ya revisó el cierre y la fecha.
 */
export class SalidasDelHato {
  private readonly retiro: AutorizadorDeRetiroDeCarne;
  private readonly deLote: SalidasDeLote;

  constructor(private readonly dependencias: DependenciasDeBajas) {
    this.retiro = new AutorizadorDeRetiroDeCarne(dependencias);
    this.deLote = new SalidasDeLote(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado si el animal no existe o es de una finca que el operador no ve.
   * @throws AnimalDadoDeBaja si el animal ya salió del hato.
   * @throws EventoFueraDeLaVida si la fecha es anterior al alta; BajaAnteriorAUnMovimiento si es anterior a su último movimiento.
   * @throws DevolucionSoloDeGanadoAjeno si se devuelve un animal que es de la empresa.
   * @throws AnimalEnRetiro, MotivoMuyCorto o AccesoDenegado según el retiro de carne.
   * @throws BajaInvalida o MuerteSinCausa si los datos no cumplen las reglas del tipo de baja.
   */
  async registrar(operador: Operador, salida: SalidaPedida): Promise<SalidaRegistrada> {
    const { repositorio, vida } = this.dependencias;
    const animal = await this.animalQueSale(salida);
    const autorizacion = await this.retiro.revisar(operador, {
      ...salida,
      arete: animal.instantanea().arete ?? null,
    });
    const baja = Baja.registrar(Identificador.desde(operador.empresaId), datosDeBaja(salida), autorizacion !== null);
    await repositorio.agregar(baja);
    await vida.darDeBaja({ animalId: salida.animalId, bajaId: baja.id.valor, fecha: salida.fecha });
    if (autorizacion) await this.retiro.registrar(operador, autorizacion, { ...salida, bajaId: baja.id.valor });
    await this.publicar(operador, { baja, animal, evento: BajaRegistrada });
    return { baja, avisos: await this.avisos(operador, salida) };
  }

  /**
   * Anula la baja: reabre lo que cerró, devuelve el animal al hato y deja la anulación en la auditoría con la baja como estaba.
   * @throws CambioSinEfecto si ya estaba anulada; MotivoMuyCorto si el motivo no sirve.
   */
  async anular(operador: Operador, baja: Baja, anulacion: AnulacionDeRegistro): Promise<void> {
    if (baja.instantanea().animalId === null) return this.deLote.anular(operador, baja, anulacion);
    const { repositorio, vida, consultas, auditoria } = this.dependencias;
    const { id, animalId, fecha } = baja.instantanea();
    const anterior = await consultas.obtener(id.valor);
    baja.anular(anulacion);
    await repositorio.guardar(baja);
    await vida.reintegrar({ animalId: animalId!, bajaId: id.valor, fecha });
    const { motivoDeAnulacion: motivo } = baja.instantanea();
    await auditoria.registrar({ recurso: 'ganaderia.bajas', registroId: id.valor, accion: 'anular', anterior, motivo });
    const animal = await animalExistente(this.dependencias.animales, animalId!);
    await this.publicar(operador, { baja, animal, evento: BajaAnulada });
  }

  private async animalQueSale(salida: SalidaPedida): Promise<Animal> {
    const { animales, vida } = this.dependencias;
    const animal = await animalExistente(animales, salida.animalId);
    const { estado, fechaDeAlta, propiedad } = animal.instantanea();
    if (estado !== 'en_hato') throw new AnimalDadoDeBaja('El animal ya salió del hato.');
    exigirDentroDeLaVida(salida.fecha, { fechaDeAlta }, 'La baja');
    if (salida.tipo === 'devolucion_al_propietario' && propiedad !== 'de_tercero')
      throw new DevolucionSoloDeGanadoAjeno('Solo se devuelve al propietario el ganado que no es de la empresa.');
    const ultimo = await vida.ultimoMovimiento(salida.animalId);
    if (salida.fecha < ultimo)
      throw new BajaAnteriorAUnMovimiento(`La baja no puede ser anterior al ${ultimo}, último movimiento del animal.`);
    await this.exigirSinAplicacionPosterior(salida);
    return animal;
  }

  /** La carne de una salida con fecha anterior a una aplicación se iría sin su retiro. */
  private async exigirSinAplicacionPosterior({ animalId, fecha, tipo }: SalidaPedida): Promise<void> {
    if (!TIPOS_CON_RETIRO_DE_CARNE.includes(tipo)) return;
    const aplicadas = await this.dependencias.aplicaciones.delAnimal(animalId);
    const posterior = aplicadas.find((a) => a.estado === 'vigente' && a.fecha > fecha);
    if (posterior)
      throw new BajaAnteriorAUnMovimiento(
        `La salida no puede ser anterior al ${posterior.fecha}: ese día se le aplicó un producto al animal.`,
      );
  }

  private async avisos(operador: Operador, salida: SalidaPedida): Promise<AvisoDeSalida[]> {
    const soporte = soporteDeBaja(salida, []);
    const regimenGeneral = await this.dependencias.regimen.esGeneral(operador, salida.fecha);
    return avisosFiscalesDeBaja({ tipo: salida.tipo, soporte, regimenGeneral });
  }

  /** Anuncia la salida o su anulación dentro de la unidad de trabajo: si se deshace, el evento tampoco queda. */
  private publicar(
    operador: Operador,
    datos: { baja: Baja; animal: Animal; evento: typeof BajaRegistrada | typeof BajaAnulada },
  ): Promise<void> {
    const { baja, animal, evento: Evento } = datos;
    const { id, fecha, tipo, causa, ventaId, pesoKg, animalId } = baja.instantanea();
    const { especie, localidadId, propiedad } = animal.instantanea();
    const soporte = soporteDeBaja({ tipo, causa }, []);
    const evento = new Evento({
      empresaId: operador.empresaId,
      localidadId,
      fecha,
      bajaId: id.valor,
      ...(animalId === null ? {} : { animalId }),
      especie,
      cabezas: 1,
      tipo,
      ...(causa === null ? {} : { causa }),
      ...(ventaId === null ? {} : { ventaId }),
      ...(pesoKg === null ? {} : { pesoKg }),
      soporte,
      propiedad,
    });
    return this.dependencias.publicadorDeEventos.publicar([evento]);
  }
}
