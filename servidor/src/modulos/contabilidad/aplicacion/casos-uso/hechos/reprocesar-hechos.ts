import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDeHecho } from '../../../dominio/hechos/estado-de-hecho.js';
import { ContabilidadSinIniciar } from '../../../dominio/errores.js';
import type { ResultadoDeReproceso } from '../../dto/hecho.dto.js';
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
  if (estado === null) return;
  resultado.revisados += 1;
  if (estado === 'contabilizado') resultado.contabilizados += 1;
  if (estado === 'sin_partida') resultado.sinPartida += 1;
  if (estado === 'anterior_al_inicio') resultado.anterioresAlInicio += 1;
  if (estado === 'con_error') resultado.conError += 1;
}

/**
 * Vuelve a procesar los eventos del registro que no tienen hecho o lo tienen pendiente o con error, en el orden en que
 * llegaron (después de enlazar una cuenta que faltaba, o de iniciar la contabilidad). Hace como máximo
 * `LIMITE_DE_REPROCESO` eventos por pasada; un reproceso no veta: cancelar algo de un período cerrado se convierte en reversa.
 */
export class ReprocesarHechos {
  private readonly procesador: ProcesadorDeEvento;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.procesador = new ProcesadorDeEvento(dependencias);
  }

  /** @throws ContabilidadSinIniciar si la empresa aún no tiene fecha de inicio. */
  ejecutar(operador: Operador): Promise<ResultadoDeReproceso> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      await this.dependencias.hechos.bloquearContabilizacion();
      const contexto = await cargarContextoDeReglas(this.dependencias);
      if (!contexto) throw new ContabilidadSinIniciar();
      const eventos = await this.dependencias.pendientes.pendientes(
        this.dependencias.catalogo.nombres,
        LIMITE_DE_REPROCESO,
      );
      const resultado = vacio();
      for (const evento of eventos) {
        contar(resultado, await this.procesador.procesar(operador, evento, { reproceso: true, contexto }));
      }
      return resultado;
    });
  }
}
