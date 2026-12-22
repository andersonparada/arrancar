import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SaldoInicialInvalido } from '../../../dominio/errores-de-saldo-inicial.js';
import type { CargaInicialDeFilaDeCiclo, CicloDto } from '../../dto/ciclo.dto.js';
import type { RegistrarSiembra } from '../ciclos/registrar-siembra.js';
import type { CargarSaldoInicialDelCiclo } from './cargar-saldo-inicial-del-ciclo.js';

/** Si la fila trae un renglón del costo al corte (rubro y costo, que se escriben juntos). */
export function filaConCostoAlCorte(carga: CargaInicialDeFilaDeCiclo): boolean {
  const { rubroDelSaldoId, costoAcumulado } = carga;
  if ((rubroDelSaldoId === null) !== (costoAcumulado === null))
    throw new SaldoInicialInvalido('El rubro y el costo acumulado se escriben juntos.');
  return rubroDelSaldoId !== null;
}

/**
 * Lo que una fila del Excel de ciclos trae de la carga inicial: la siembra real (solo si el ciclo aún no la tiene) y un
 * renglón del costo acumulado al corte, con las mismas reglas del formulario. Corre dentro de la transacción de la fila.
 */
export class CargarFilaDeCiclo {
  constructor(
    private readonly sembrar: RegistrarSiembra,
    private readonly cargarSaldo: CargarSaldoInicialDelCiclo,
  ) {}

  /**
   * @throws SaldoInicialInvalido si falta la fecha de corte o el rubro y el costo no vienen juntos.
   * @throws las mismas que `RegistrarSiembra` y `CargarSaldoInicialDelCiclo`.
   */
  async ejecutar(
    operador: Operador,
    entrada: { ciclo: CicloDto; carga: CargaInicialDeFilaDeCiclo },
  ): Promise<CicloDto> {
    const { carga } = entrada;
    const conCosto = filaConCostoAlCorte(carga);
    let ciclo = entrada.ciclo;
    if (carga.fechaDeSiembra && ciclo.fechaDeSiembra === null)
      ciclo = await this.sembrar.ejecutar(operador, { cicloId: ciclo.id, fecha: carga.fechaDeSiembra });
    if (conCosto) await this.cargarCosto(operador, { ciclo, carga });
    return ciclo;
  }

  private async cargarCosto(
    operador: Operador,
    { ciclo, carga }: { ciclo: CicloDto; carga: CargaInicialDeFilaDeCiclo },
  ): Promise<void> {
    const fechaDeCorte = carga.fechaDeCorte ?? ciclo.saldoInicialEn;
    if (fechaDeCorte === null) throw new SaldoInicialInvalido('Escriba la fecha de corte del costo acumulado.');
    await this.cargarSaldo.ejecutar(operador, {
      cicloId: ciclo.id,
      solicitud: {
        fechaDeCorte,
        renglones: [{ rubroId: carga.rubroDelSaldoId ?? '', monto: carga.costoAcumulado ?? '' }],
      },
    });
  }
}
