import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { claseDeLaAnulacion, diaDeLaAnulacion } from '../../../dominio/hechos/anulaciones-de-lo-recogido.js';
import { AltaPorContabilizar, AnulacionDeLoRecogidoPorRevisar } from '../../../dominio/hechos/errores-de-hechos.js';
import { despuesDeArmar } from '../../../dominio/hechos/momento-de-la-apertura.js';
import { laAperturaLoTrae } from '../../../dominio/hechos/partida-contraria.js';
import type { PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Anulando } from './anulacion-de-lo-recogido.js';
import { SE_CONTABILIZA_AL_ARMAR } from './anulacion-de-lo-recogido.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import type { Generado } from './generador-de-hecho.js';
import { GeneradorDePartida } from './generador-de-partida.js';

type Datos = EventosDominio['bancos.cheque_posfechado_anulado'];

const GLOSA = 'Anulación de un cheque de apertura que ya no es de ningún pago';
const DESCRIPCION = 'Cheque de apertura anulado en Bancos. Se salda al clasificar lo que el cheque pagaba';

const sinPartida = (): Generado => ({ estado: 'sin_partida', reprocesar: [] });

/**
 * Anular en Bancos un cheque posfechado de la carga que no es de ningún pago (CT-ORI-h). La contabilidad tiene el banco
 * rebajado por él si es anterior al inicio contable (lo trae la apertura) o si se ligó a un pago y la partida se quedó
 * al desligarlo: se asienta Debe Banco / Haber transitoria.
 */
export class AnulacionDelPosfechado {
  private readonly generador: GeneradorDePartida;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.generador = new GeneradorDePartida(dependencias);
  }

  /**
   * @returns cómo quedó el hecho, o `null` si no es la anulación de un cheque así.
   * @throws AltaPorContabilizar si el pago que lo ligó todavía espera; AnulacionDeLoRecogidoPorRevisar si la apertura
   *   lo trae pero Bancos no informó en ella.
   */
  async procesar(operador: Operador, anulando: Anulando): Promise<Generado | null> {
    const { evento, contexto } = anulando;
    if (evento.nombre !== 'bancos.cheque_posfechado_anulado') return null;
    const datos = evento.datos as Datos;
    if (datos.fechaOriginal >= contexto.fechaDeInicio)
      return (await this.bajoElBanco(anulando)) ? this.asentar(operador, anulando) : sinPartida();
    if (!contexto.aperturaArmadaEn) return { estado: 'pendiente', motivo: SE_CONTABILIZA_AL_ARMAR, reprocesar: [] };
    return this.deLaApertura(operador, anulando);
  }

  private async deLaApertura(operador: Operador, anulando: Anulando): Promise<Generado | null> {
    const { evento, contexto, cancelacion } = anulando;
    const momento = {
      desdeElInicio: diaDeLaAnulacion(evento, cancelacion.fechaDelHecho) >= contexto.fechaDeInicio,
      despuesDeArmar: despuesDeArmar(evento, contexto),
    };
    if (!laAperturaLoTrae(claseDeLaAnulacion(evento), momento)) return null;
    const inicio = await this.dependencias.inicios.obtener();
    if (!inicio?.modulosDeLaApertura?.has('bancos')) throw porRevisar(evento.datos as Datos);
    return this.asentar(operador, anulando);
  }

  /** Si algún pago ligado a este cheque dejó su partida contra el banco. */
  private async bajoElBanco({ evento }: Anulando): Promise<boolean> {
    const dato = { llave: 'movimientoId', valor: (evento.datos as Datos).movimientoId };
    const pagos = await this.dependencias.pendientes.conDato(['cuentas-por-pagar.pago_registrado'], dato);
    if (pagos.some(({ estado }) => estado === 'contabilizado')) return true;
    if (pagos.some(({ estado }) => estado !== 'sin_partida' && estado !== 'anterior_al_inicio'))
      throw new AltaPorContabilizar(evento.nombre);
    return pagos.length > 0;
  }

  private async asentar(operador: Operador, { evento, contexto, cancelacion }: Anulando): Promise<Generado> {
    const datos = evento.datos as Datos;
    const { cuentaBancariaId, montoCentavos } = datos;
    const dia = diaDeLaAnulacion(evento, cancelacion.fechaDelHecho);
    const plan: PartidaPlanificada = {
      fechaDelHecho: fechaDeLaDevolucion(datos, { dia, inicio: contexto.fechaDeInicio }),
      glosa: GLOSA,
      origen: cancelacion.origen,
      lineas: [
        { rol: 'cuenta_bancaria', llave: cuentaBancariaId, cuentaBancariaId, debe: montoCentavos, haber: 0 },
        { rol: 'apertura_por_regularizar', debe: 0, haber: montoCentavos, descripcion: DESCRIPCION },
      ],
      deLoRecogido: true,
    };
    await this.generador.generar(operador, { eventoId: evento.id, planes: [plan] });
    return { estado: 'contabilizado', reprocesar: [] };
  }
}

/**
 * El día de la anulación, nunca antes del inicio. Sin inverso tampoco antes de la fecha del cheque: la partida que lo
 * rebajó lleva esa fecha y, en un posfechado anulado antes de ella, el banco quedaría de más hasta entonces. Con inverso
 * manda la fecha del inverso, que es como cuenta Bancos.
 */
function fechaDeLaDevolucion(
  { forma, fechaOriginal }: Datos,
  { dia, inicio }: { dia: string; inicio: string },
): string {
  const minima = forma === 'sin_inverso' && fechaOriginal > inicio ? fechaOriginal : inicio;
  return dia > minima ? dia : minima;
}

const porRevisar = ({ fechaOriginal, montoCentavos }: Datos): AnulacionDeLoRecogidoPorRevisar =>
  new AnulacionDeLoRecogidoPorRevisar({
    corregido: false,
    que: 'un cheque de apertura',
    fecha: fechaOriginal,
    monto: deCentavos(montoCentavos),
  });
