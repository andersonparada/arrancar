import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  dtoGuardado,
  type DependenciasDeSaldosIniciales,
} from '../../apoyo/saldos-iniciales/dependencias-de-saldos-iniciales.js';
import { claseSugerida } from '../../../dominio/cobros/clases-de-recibo.js';
import type { ClasesDeFormasActivas } from '../../puertos/puertos-de-cobros.js';
import { saldoInicialDto, type PaginaDeSaldosInicialesDto, type SaldoInicialDto } from '../../dto/saldo-inicial.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

type Dependencias = Pick<DependenciasDeSaldosIniciales, 'guardia' | 'saldosIniciales' | 'cargaInicial'>;
type DependenciasDeListar = Dependencias & { formas: ClasesDeFormasActivas };

export interface PeticionDeLista {
  clienteId?: string | undefined;
  pagina: number;
  limite: number;
}

/** Los saldos iniciales vigentes con la carga inicial (para que la pantalla diga si todavía se puede cargar). */
export class ListarSaldosIniciales extends CasoDeUsoConFuncion<PeticionDeLista, PaginaDeSaldosInicialesDto> {
  readonly requisito = exento('Solo lee; con la cartera apagada lo cargado queda de solo lectura');

  constructor(private readonly dependencias: DependenciasDeListar) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, pedido: PeticionDeLista): Promise<PaginaDeSaldosInicialesDto> {
    const { clienteId, pagina, limite } = pedido;
    const carga = await this.dependencias.cargaInicial.obtener(operador);
    const filas = await this.dependencias.saldosIniciales.listar({ clienteId });
    const elementos = filas.slice((pagina - 1) * limite, pagina * limite).map(saldoInicialDto);
    const sugerida = claseSugerida(await this.dependencias.formas.clases());
    return { carga, claseSugerida: sugerida, elementos, total: filas.length, pagina, limite };
  }
}

export class ObtenerSaldoInicial extends CasoDeUsoConFuncion<string, SaldoInicialDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado */
  protected correr(_operador: Operador, id: string): Promise<SaldoInicialDto> {
    return dtoGuardado(this.dependencias.saldosIniciales, id);
  }
}
