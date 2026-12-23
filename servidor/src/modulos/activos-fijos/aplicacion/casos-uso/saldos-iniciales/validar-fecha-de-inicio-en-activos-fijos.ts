import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ActivosConFechaFueraDeLaCarga } from '../../../dominio/errores-de-saldo-inicial.js';
import type { ConflictosConLaFechaDeInicio } from '../../puertos/consultas-saldos-iniciales.js';
import type { DependenciasDeSaldosIniciales } from './dependencias-de-saldos-iniciales.js';

type Lectura = Pick<DependenciasDeSaldosIniciales, 'unidadDeTrabajo' | 'consultas' | 'saldos'>;

/** Lo que trae el aviso `empresas.fecha_de_inicio_por_cambiar`. */
export interface AvisoDeFechaDeInicio {
  empresaId: string;
  /** La fecha nueva, `AAAA-MM-DD`. */
  fechaDeInicio: string;
}

type Cantidades = Omit<ConflictosConLaFechaDeInicio, 'hayCierres'>;

/** Esas notas quedarían asentadas antes de la fecha desde la que cuentan (CT-ORI-g, C-8). */
function notasAnteriores(cantidad: number): string {
  const aplicadas = cantidad === 1 ? 'nota de crédito aplicada' : 'notas de crédito aplicadas';
  return (
    `Hay ${cantidad} ${aplicadas} a activos antes de esa fecha. Anule su aplicación, cambie la fecha y ` +
    `aplíquela${cantidad === 1 ? '' : 's'} otra vez a partir de ese día.`
  );
}

/** Cada cosa que la fecha nueva dejaría fuera de lugar, con lo que se dice de ella, en el orden en que se revisa. */
const RECHAZOS: readonly [keyof Cantidades, (cantidad: number) => string][] = [
  [
    'saldosConFechaPosterior',
    (n) => `${n} saldos iniciales de activos fijos tienen adquisición o inicio de uso desde esa fecha.`,
  ],
  [
    'saldosConDivisiones',
    (n) => `${n} saldos iniciales de activos fijos ya se dividieron: anule esas divisiones antes de cambiar la fecha.`,
  ],
  ['otrosConUsoAnterior', (n) => `${n} activos fijos están en uso desde antes de esa fecha y no son saldo inicial.`],
  [
    'otrosConAdquisicionAnterior',
    (n) => `${n} activos fijos tienen adquisición anterior a esa fecha y no son saldo inicial.`,
  ],
  ['notasSinMarcaAnteriores', notasAnteriores],
  ['mejorasAnteriores', (n) => `${n} mejoras o costos posteriores de activos fijos tienen fecha anterior a esa fecha.`],
];

function exigirSinConflictos(conflictos: ConflictosConLaFechaDeInicio): void {
  if (conflictos.hayCierres) throw new ActivosConFechaFueraDeLaCarga('ya hay meses de depreciación cerrados.');
  for (const [clave, mensaje] of RECHAZOS) {
    if (conflictos[clave] > 0) throw new ActivosConFechaFueraDeLaCarga(mensaje(conflictos[clave]));
  }
}

/**
 * Responde al aviso `empresas.fecha_de_inicio_por_cambiar`, que llega dentro de la transacción de Empresas (§8). Rechaza
 * el cambio si algún saldo inicial tendría adquisición o inicio de uso igual o posterior a la fecha nueva o tiene una
 * división vigente (sus tramos no se reubican), si algún activo de otro origen quedaría en uso desde antes, o con
 * adquisición anterior sin una compra del libro que lo respalde, si hay notas de crédito sin marca aplicadas o mejoras
 * antes de ella, o si ya hay un cierre de depreciación. Si no, actualiza el día de corte de los saldos y el mes de arranque de sus tramos (en la misma transacción de Empresas).
 */
export class ValidarFechaDeInicioEnActivosFijos {
  constructor(private readonly dependencias: Lectura) {}

  /** @throws ActivosConFechaFueraDeLaCarga si algún activo o cierre impide el cambio. */
  ejecutar(operador: Operador, aviso: AvisoDeFechaDeInicio): Promise<void> {
    const { unidadDeTrabajo, consultas, saldos } = this.dependencias;
    return unidadDeTrabajo.ejecutar({ ...operador, empresaId: aviso.empresaId }, async () => {
      exigirSinConflictos(await consultas.conflictosConLaFechaDeInicio(aviso.fechaDeInicio));
      await saldos.reubicar(aviso.fechaDeInicio);
    });
  }
}
