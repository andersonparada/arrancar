import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { diaDeLaAnulacion } from '../../../dominio/hechos/anulaciones-de-lo-recogido.js';
import type {
  CancelacionPlanificada,
  ContextoDeReglas,
  EventoParaRegla,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { chequeQueNoBajoElBanco } from '../../../dominio/hechos/reglas/cuentas-por-pagar-pagos.js';
import { CanceladorDePartidas } from './cancelador-de-partidas.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import type { Generado } from './generador-de-hecho.js';
import { vigentesDelMomento } from './partidas-del-momento.js';

interface Anulando {
  evento: EventoParaRegla;
  contexto: ContextoDeReglas;
  cancelacion: CancelacionPlanificada;
}

/**
 * Anular un cheque de apertura que se ligó contra la transitoria (CT-ORI-h): su partida se queda, porque la transitoria
 * la salda el contador, y se asienta Debe Banco / Haber Proveedores con la fecha de la anulación. Queda marcada como de
 * lo recogido: al rearmar se anula y se vuelve a evaluar con lo que traiga la apertura nueva.
 */
export class AnulacionDelChequeLigado {
  private readonly cancelador: CanceladorDePartidas;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.cancelador = new CanceladorDePartidas(dependencias);
  }

  /** @returns cómo quedó el hecho, o `null` si no es la anulación de un cheque así. */
  async procesar(operador: Operador, anulando: Anulando): Promise<Generado | null> {
    const { evento, cancelacion, contexto } = anulando;
    const cuenta = await this.cuentaDelCheque(evento, contexto);
    if (!cuenta) return null;
    const vigentes = await vigentesDelMomento(this.dependencias, cancelacion.origen, evento.numero);
    const partidas = vigentes.filter((partida) => !partida.instantanea().deLoRecogido);
    if (partidas.length === 0) return null;
    const plan: CancelacionPlanificada = {
      ...cancelacion,
      fechaDelHecho: diaDeLaAnulacion(evento, cancelacion.fechaDelHecho),
      cancelacion: { forma: 'reversar', ajustes: { periodoDeclarado: false, transitoriaAlBanco: cuenta } },
    };
    const causa = { eventoId: evento.id, nombre: evento.nombre };
    await this.cancelador.deshacerDeLoRecogido(operador, { partidas, plan, causa });
    return { estado: 'contabilizado', reprocesar: [] };
  }

  private async cuentaDelCheque(evento: EventoParaRegla, contexto: ContextoDeReglas): Promise<string | null> {
    if (evento.nombre !== 'cuentas-por-pagar.pago_anulado') return null;
    const datos = evento.datos as EventosDominio['cuentas-por-pagar.pago_anulado'];
    // Desligar (sin anular en Bancos) deja el cheque en el banco: no hay dinero que devolver.
    if (datos.anulacionEnBancos === null) return null;
    const dato = { llave: 'pagoId', valor: datos.pagoId };
    const [alta] = await this.dependencias.pendientes.conDato(['cuentas-por-pagar.pago_registrado'], dato);
    return alta ? chequeQueNoBajoElBanco(alta.evento, contexto) : null;
  }
}
