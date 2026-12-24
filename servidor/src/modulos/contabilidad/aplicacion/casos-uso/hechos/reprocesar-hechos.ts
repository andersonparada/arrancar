import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDeHecho } from '../../../dominio/hechos/estado-de-hecho.js';
import { ContabilidadSinIniciar } from '../../../dominio/errores.js';
import type { ContextoDeReglas, EventoParaRegla } from '../../../dominio/hechos/plan-de-hecho.js';
import type { ResultadoDeReproceso } from '../../dto/hecho.dto.js';
import { exigirInicioSegunLaCarga } from '../apertura/inicio-segun-la-carga.js';
import { CompletadorDeCierre } from './completador-de-cierre.js';
import { cargarContextoDeReglas } from './contexto-de-reglas.js';
import { LIMITE_DE_REPROCESO, type DependenciasDeHechos } from './dependencias-de-hechos.js';
import { ProcesadorDeEvento } from './procesador-de-evento.js';

const vacio = (): ResultadoDeReproceso => ({
  revisados: 0,
  contabilizados: 0,
  sinPartida: 0,
  anterioresAlInicio: 0,
  conError: 0,
});

function contar(resultado: ResultadoDeReproceso, estado: EstadoDeHecho | null): void {
  // Lo que espera a que se arme la apertura no es avance: con muchos así no se llegaría a los demás.
  if (estado === null || estado === 'pendiente') return;
  resultado.revisados += 1;
  if (estado === 'contabilizado') resultado.contabilizados += 1;
  if (estado === 'sin_partida') resultado.sinPartida += 1;
  if (estado === 'anterior_al_inicio') resultado.anterioresAlInicio += 1;
  if (estado === 'con_error') resultado.conError += 1;
}

/**
 * Vuelve a procesar los eventos del registro que no tienen hecho o lo tienen pendiente o con error, en el orden en que
 * llegaron (después de enlazar una cuenta que faltaba, o de iniciar la contabilidad). Avanza por páginas de
 * `LIMITE_DE_REPROCESO` con un cursor por orden de llegada, así los que siguen con error no traban a los demás; se detiene
 * al resolver ese tanto de eventos (si quedan más, se vuelve a pedir). Un reproceso no veta: cancelar algo de un período
 * cerrado se convierte en reversa.
 */
export class ReprocesarHechos {
  private readonly procesador: ProcesadorDeEvento;

  private readonly completador: CompletadorDeCierre;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.completador = new CompletadorDeCierre(dependencias);
    this.procesador = new ProcesadorDeEvento(dependencias);
  }

  /**
   * @throws ContabilidadSinIniciar si la empresa aún no tiene fecha de inicio.
   * @throws InicioInvalido si el inicio de la contabilidad ya no corresponde al de la empresa.
   */
  ejecutar(operador: Operador): Promise<ResultadoDeReproceso> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const carga = await this.dependencias.cargaInicial.obtener(operador);
      await this.dependencias.hechos.bloquearContabilizacion();
      const cargado = await cargarContextoDeReglas(this.dependencias, operador, carga);
      if (!cargado) throw new ContabilidadSinIniciar();
      if (carga.fechaDeInicio) exigirInicioSegunLaCarga(cargado.inicio, carga.fechaDeInicio);
      return this.porPaginas(operador, cargado.contexto);
    });
  }

  private async porPaginas(operador: Operador, contexto: ContextoDeReglas): Promise<ResultadoDeReproceso> {
    const resultado = vacio();
    let despuesDe = 0;
    while (resultado.revisados - resultado.conError < LIMITE_DE_REPROCESO) {
      const eventos = await this.dependencias.pendientes.pendientes(this.dependencias.catalogo.nombres, {
        limite: LIMITE_DE_REPROCESO,
        despuesDe,
      });
      if (eventos.length === 0) break;
      despuesDe = await this.procesarPagina(operador, eventos, { contexto, resultado });
    }
    return resultado;
  }

  /**
   * Se detiene si un evento devolvió a pendientes a otros posteriores, que pueden no venir en esta página.
   *
   * @returns el orden de llegada del último procesado.
   */
  private async procesarPagina(
    operador: Operador,
    eventos: readonly EventoParaRegla[],
    { contexto, resultado }: { contexto: ContextoDeReglas; resultado: ResultadoDeReproceso },
  ): Promise<number> {
    let ultimo = Number.MAX_SAFE_INTEGER;
    let devolvio = false;
    const opciones = { reproceso: true, contexto, alDevolverPendientes: () => (devolvio = true) };
    for (const evento of eventos) {
      const completo = await this.completador.completar(operador, evento);
      contar(resultado, await this.procesador.procesar(operador, completo, opciones));
      ultimo = evento.numero ?? Number.MAX_SAFE_INTEGER;
      if (devolvio) break;
    }
    return ultimo;
  }
}
