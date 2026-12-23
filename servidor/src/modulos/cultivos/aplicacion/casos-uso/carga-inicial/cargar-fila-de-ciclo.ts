import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SaldoInicialInvalido } from '../../../dominio/errores-de-saldo-inicial.js';
import type { CargaInicialDeFilaDeCiclo, CicloDto } from '../../dto/ciclo.dto.js';
import type { RegistrarSiembra } from '../ciclos/registrar-siembra.js';
import type { CargarSaldoInicialDelCiclo } from './cargar-saldo-inicial-del-ciclo.js';

/** Lo que quedó de una fila del Excel de ciclos y lo que hay que avisar de ella. */
export interface FilaDeCicloCargada {
  ciclo: CicloDto;
  avisos: { campo: string; mensaje: string }[];
}

/** En qué columna sale cada aviso del saldo; los demás no salen: el ciclo es nuevo y no tiene compras ni cosechas. */
const COLUMNA_DEL_AVISO: Readonly<Record<string, string>> = {
  corte_distinto_del_dia_anterior: 'fechaDeCorte',
  compras_anteriores_en_bolsa_comun: 'costoAcumulado',
};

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
  ): Promise<FilaDeCicloCargada> {
    const { carga } = entrada;
    const conCosto = filaConCostoAlCorte(carga);
    let ciclo = entrada.ciclo;
    if (carga.fechaDeSiembra && ciclo.fechaDeSiembra === null)
      ciclo = await this.sembrar.ejecutar(operador, { cicloId: ciclo.id, fecha: carga.fechaDeSiembra });
    const avisos = conCosto ? await this.cargarCosto(operador, { ciclo, carga }) : [];
    return { ciclo, avisos };
  }

  /** Los avisos del saldo salen una sola vez por ciclo: en su primera fila con costo. */
  private async cargarCosto(
    operador: Operador,
    { ciclo, carga }: { ciclo: CicloDto; carga: CargaInicialDeFilaDeCiclo },
  ): Promise<FilaDeCicloCargada['avisos']> {
    const fechaDeCorte = carga.fechaDeCorte ?? ciclo.saldoInicialEn;
    if (fechaDeCorte === null) throw new SaldoInicialInvalido('Escriba la fecha de corte del costo acumulado.');
    const { avisos } = await this.cargarSaldo.ejecutar(operador, {
      cicloId: ciclo.id,
      solicitud: {
        fechaDeCorte,
        renglones: [{ rubroId: carga.rubroDelSaldoId ?? '', monto: carga.costoAcumulado ?? '' }],
      },
    });
    if (ciclo.saldoInicialEn !== null) return [];
    return avisos.flatMap(({ codigo, mensaje }) => {
      const campo = COLUMNA_DEL_AVISO[codigo];
      return campo ? [{ campo, mensaje }] : [];
    });
  }
}
