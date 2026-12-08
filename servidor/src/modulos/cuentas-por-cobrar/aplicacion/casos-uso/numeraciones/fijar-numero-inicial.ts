import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  CorrelativoNoPuedeBajar,
  NumeroDeCorrelativoFueraDeRango,
} from '../../../../core/compartido/dominio/numero-de-correlativo.js';
import { NumeracionUsada } from '../../../dominio/numeracion-de-control.js';
import type { NumeracionDto } from '../../dto/numeracion.dto.js';
import { NumeroInicialNoPermitido } from '../../errores-de-numeracion.js';
import {
  exigirAlcanceDeLaCaja,
  numeracionParaActualizar,
  type DependenciasDeNumeraciones,
} from '../../apoyo/numeraciones/dependencias-de-numeraciones.js';
import { claveDeCorrelativo, presentarNumeraciones } from '../../apoyo/numeraciones/presentar-numeraciones.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

interface NumeroInicial {
  numeracionId: string;
  numero: number;
}

export class FijarNumeroInicial extends CasoDeUsoConFuncion<NumeroInicial, NumeracionDto> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeNumeraciones) {
    super(dependencias.guardia);
  }

  /**
   * Fija con qué número sigue la numeración (para seguir un talonario que ya llevaban), solo antes del primer documento
   * y solo hacia arriba. Es la única acción que pone un número a mano: queda en la auditoría (`ajustar`) con el antes y
   * el después. Si se fijó de más, la salida es eliminar la numeración y crear otra.
   * @throws NumeracionUsada si ya tiene documentos; NumeroInicialNoPermitido si está fuera de 1 a 9 999 999 o por debajo del actual.
   */
  protected async correr(operador: Operador, { numeracionId, numero }: NumeroInicial): Promise<NumeracionDto> {
    const { repositorio, consultas, correlativos, reloj, auditoria } = this.dependencias;
    const numeracion = await numeracionParaActualizar(repositorio, numeracionId);
    await exigirAlcanceDeLaCaja(this.dependencias, operador, numeracion.instantanea().cajaId);
    if (await repositorio.enUso(numeracion.id)) {
      throw new NumeracionUsada('La numeración ya tiene documentos: su número inicial no se cambia.');
    }
    const fecha = await reloj.hoy(operador);
    const clave = claveDeCorrelativo(numeracionId);
    const antes = (await correlativos.proximo(clave, fecha)).numero;
    await this.fijar({ clave, fecha, numero });
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.numeraciones',
      registroId: numeracionId,
      accion: 'ajustar',
      anterior: { proximoAntes: antes, proximoDespues: numero },
    });
    return (await presentarNumeraciones(this.dependencias, operador, [await consultas.obtener(numeracionId)]))[0]!;
  }

  private async fijar({ clave, fecha, numero }: { clave: string; fecha: string; numero: number }): Promise<void> {
    try {
      await this.dependencias.correlativos.fijarProximo(clave, fecha, numero);
    } catch (error) {
      if (error instanceof NumeroDeCorrelativoFueraDeRango || error instanceof CorrelativoNoPuedeBajar) {
        throw new NumeroInicialNoPermitido(error.message);
      }
      throw error;
    }
  }
}
