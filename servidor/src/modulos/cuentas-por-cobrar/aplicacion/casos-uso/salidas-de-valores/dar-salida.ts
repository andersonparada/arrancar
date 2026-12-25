import { createHash } from 'node:crypto';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { SalidaConClaveReutilizada } from '../../../dominio/salidas/errores-de-salidas.js';
import { SalidaDeValoresRegistrada } from '../../../dominio/salidas/eventos-de-salidas.js';
import {
  contenidoDeLaSalida,
  type ContenidoDeSalida,
  type DatosDeLaSalida,
  type SalidaDeValores,
} from '../../../dominio/salidas/salida-de-valores.js';
import {
  RECURSO_DE_SALIDAS,
  type DependenciasDeSalidas,
} from '../../apoyo/salidas-de-valores/dependencias-de-salidas.js';
import { revisarLaSalida } from '../../apoyo/salidas-de-valores/revisar-la-salida.js';
import { datosDeSalidaDto, salidaDto, type SalidaDeValoresDto } from '../../dto/salida-de-valores.dto.js';
import type { HuellaDeSalida } from '../../puertos/puertos-de-salidas.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

export interface PeticionDeSalida extends Omit<DatosDeLaSalida, 'efectivoCentavos'> {
  /** Con dos decimales. */
  efectivo: string;
  /** Hoy si falta. */
  fecha?: string | undefined;
  claveDeIdempotencia?: string | undefined;
}

function huellaDe({ claveDeIdempotencia, fecha }: PeticionDeSalida, contenido: ContenidoDeSalida): HuellaDeSalida {
  if (!claveDeIdempotencia) return { claveDeIdempotencia: null, hashDelContenido: null };
  const canonico = JSON.stringify([fecha ?? null, contenido]);
  return { claveDeIdempotencia, hashDelContenido: createHash('sha256').update(canonico).digest('hex') };
}

/**
 * Saca dinero del guardado (CXC-DG-C): al banco sin el módulo Bancos, a un gasto, al dueño, a otra cosa o, desde
 * Planilla, a pagar a la gente. Con el candado del dinero puesto: nadie saca dos veces lo mismo. Deja el rastro y
 * publica la salida en la misma transacción. Reenviar la misma clave con lo mismo devuelve la salida ya hecha.
 */
export class DarSalida extends CasoDeUsoConFuncion<PeticionDeSalida, SalidaDeValoresDto> {
  readonly requisito = bajandoElDinero(segunLaOperacion('El dinero sin caja existe sin ninguna función'));

  constructor(private readonly dependencias: DependenciasDeSalidas) {
    super(dependencias.guardia);
  }

  /**
   * @throws SalidaInvalida, EfectivoGuardadoInsuficiente, DineroYaContado, MesDeSalidaCerrado, SalidaAlBancoConBancos,
   * BoletaRepetida, ConceptoDeGastoNoDisponible, SalidaConClaveReutilizada
   */
  protected async correr(operador: Operador, pedido: PeticionDeSalida): Promise<SalidaDeValoresDto> {
    const contenido = contenidoDeLaSalida({ ...pedido, efectivoCentavos: aCentavos(pedido.efectivo) });
    const huella = huellaDe(pedido, contenido);
    const previa = await this.previa(huella);
    if (previa) return this.leer(previa);
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    const conceptoNombre = await revisarLaSalida(this.dependencias, operador, { contenido, fecha, hoy });
    const salida = await this.guardar({ contenido, fecha, huella });
    await this.dependencias.publicadorEventos.publicar([
      new SalidaDeValoresRegistrada({ empresaId: operador.empresaId, salida, conceptoNombre }),
    ]);
    return this.leer(salida.id);
  }

  private async previa({ claveDeIdempotencia, hashDelContenido }: HuellaDeSalida): Promise<string | null> {
    if (claveDeIdempotencia === null) return null;
    const previa = await this.dependencias.salidas.porClave(claveDeIdempotencia);
    if (!previa) return null;
    if (previa.hashDelContenido !== hashDelContenido) throw new SalidaConClaveReutilizada();
    return previa.id;
  }

  private async guardar({
    contenido,
    fecha,
    huella,
  }: {
    contenido: ContenidoDeSalida;
    fecha: string;
    huella: HuellaDeSalida;
  }): Promise<SalidaDeValores> {
    const { salidas, numerador, auditoria } = this.dependencias;
    const { numero, anio } = await numerador.siguiente(fecha);
    const salida: SalidaDeValores = {
      ...{ id: crypto.randomUUID(), anioDeNumero: anio, numero, fecha, estado: 'vigente' },
      ...contenido,
    };
    await salidas.agregar({ ...salida, ...huella });
    const anterior = datosDeSalidaDto(salida);
    await auditoria.registrar({ recurso: RECURSO_DE_SALIDAS, registroId: salida.id, accion: 'crear', anterior });
    return salida;
  }

  private async leer(id: string): Promise<SalidaDeValoresDto> {
    const fila = await this.dependencias.lecturas.buscar(id);
    if (!fila) throw new RecursoNoEncontrado('La salida');
    return salidaDto(fila);
  }
}
