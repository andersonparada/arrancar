import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { avisosDeLaPropuesta } from '../../../dominio/avisos-de-castigo.js';
import { claseDelCargo, exigirCargoCastigable } from '../../../dominio/castigo.js';
import { etiquetaDe, type DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-de-castigo.js';
import type { DependenciasDeCastigos } from '../../apoyo/castigos/dependencias-de-castigos.js';
import { fechaMinimaPara } from '../../apoyo/castigos/fecha-minima.js';
import { entornoDelAviso } from '../../apoyo/castigos/leer-castigo.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export interface PeticionDePropuesta {
  cargoId: string;
  /** Lo que se piensa castigar; todo lo que se debe si falta. */
  monto?: string | undefined;
  /** La escrita en la ventana (hoy si falta): solo cambia el aviso de ISR, no entra en la fecha mínima. */
  fecha?: string | undefined;
}

/** Lo que la ventana muestra antes de castigar: cuánto se debe, desde cuándo y qué advertir. */
export interface PropuestaDeCastigo {
  cargoId: string;
  documento: string;
  clienteNombre: string;
  saldo: string;
  fechaMinima: string;
  motivoDeFechaMinima: string;
  avisos: string[];
  /** El del régimen de ISR de la fecha pedida; `null` si el cargo no depende de él. */
  avisoDeIsr: string | null;
}

export class ProponerCastigo extends CasoDeUsoConFuncion<PeticionDePropuesta, PropuestaDeCastigo> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeCastigos) {
    super(dependencias.guardia);
  }

  protected override abrir(
    contexto: Operador,
    trabajo: () => Promise<PropuestaDeCastigo>,
  ): Promise<PropuestaDeCastigo> {
    return this.dependencias.guardia.consultar(contexto, trabajo);
  }

  /** @throws RecursoNoEncontrado, CargoNoDisponible, FechaDeAplicacionInvalida */
  protected async correr(operador: Operador, pedido: PeticionDePropuesta): Promise<PropuestaDeCastigo> {
    const fila = await this.dependencias.consultas.buscar(pedido.cargoId);
    if (!fila) throw new RecursoNoEncontrado('El documento');
    const { documento, saldoCentavos } = fila;
    exigirCargoCastigable(documento);
    const pedidoEnCentavos = pedido.monto === undefined ? saldoCentavos : aCentavos(pedido.monto);
    const montoCentavos = Math.min(pedidoEnCentavos, saldoCentavos);
    const hoy = await this.dependencias.reloj.hoy(operador);
    const minima = await fechaMinimaPara(this.dependencias, operador, { cargo: documento, montoCentavos, hoy });
    const fecha = pedido.fecha ?? hoy;
    exigirFechaNoFutura(fecha, hoy, minima);
    return {
      cargoId: pedido.cargoId,
      documento: etiquetaDe(documento),
      clienteNombre: fila.clienteNombre,
      saldo: deCentavos(saldoCentavos),
      fechaMinima: minima.fecha,
      motivoDeFechaMinima: minima.motivo,
      ...(await this.avisos(operador, documento, fecha)),
    };
  }

  private async avisos(operador: Operador, documento: DocumentoPorCobrar, fecha: string) {
    return avisosDeLaPropuesta({
      ...(await entornoDelAviso(this.dependencias, operador)),
      clase: claseDelCargo(documento),
      tipo: documento.tipo,
      regimenIsr: await this.dependencias.empresa.regimenIsr(operador.empresaId, fecha),
    });
  }
}
