import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { CifraDelCuadre, HallazgoDeCierre } from '../../../../core/contratos/empresas.contratos.js';
import { enDiaMesAnio } from '../../../dominio/subproducto-tras-cierre.js';
import type { RegistroDeCarga, SaldoDeCultivos } from '../../puertos/carga-inicial.js';

const plural = (cantidad: number, singular: string, varios: string): string => (cantidad === 1 ? singular : varios);

const aviso = (codigo: string, mensaje: string, registro: RegistroDeCarga | null): HallazgoDeCierre => ({
  codigo,
  nivel: 'aviso',
  mensaje,
  registro,
});

/** Lo que la revisión nombra de un aviso: los registros que el operador ve y cuántos hay en toda la empresa. */
export interface RegistrosDelAviso {
  nombrados: RegistroDeCarga[];
  totalDeLaEmpresa: number;
}

/** Un aviso por registro nombrado y, si hay más en la empresa que los nombrados, uno que cuenta el resto. */
function avisosDe(entrada: {
  registros: RegistrosDelAviso;
  codigo: string;
  mensajeDe: () => string;
  resto: (cantidad: number) => string;
}): HallazgoDeCierre[] {
  const { registros, codigo, mensajeDe, resto } = entrada;
  const avisos = registros.nombrados.map((registro) => aviso(codigo, mensajeDe(), registro));
  const faltan = registros.totalDeLaEmpresa - registros.nombrados.length;
  return faltan > 0 ? [...avisos, aviso(`${codigo}_sin_nombrar`, resto(faltan), null)] : avisos;
}

/** Los avisos de la revisión: ciclos sin costo al corte y plantaciones en producción sin activo, sin dinero. */
export function hallazgosDeCarga(entrada: {
  sinSaldo: RegistrosDelAviso;
  sinActivo: RegistrosDelAviso;
  antesDe: string;
}): HallazgoDeCierre[] {
  const { sinSaldo, sinActivo, antesDe } = entrada;
  return [
    ...avisosDe({
      registros: sinSaldo,
      codigo: 'ciclo_sin_saldo_inicial',
      mensajeDe: () => `Empezó antes del ${enDiaMesAnio(antesDe)} y no trae su costo acumulado al corte.`,
      resto: (n) =>
        `Hay ${n} ${plural(n, 'ciclo más', 'ciclos más')} sin costo acumulado al corte que no se nombran aquí (no ${plural(n, 'lo', 'los')} ve o pasan de 100).`,
    }),
    ...avisosDe({
      registros: sinActivo,
      codigo: 'plantacion_en_produccion_sin_activo',
      mensajeDe: () => 'Está en producción y no tiene activo ligado en Activos fijos.',
      resto: (n) =>
        `Hay ${n} ${plural(n, 'plantación más', 'plantaciones más')} en producción sin activo que no se nombran aquí (no ${plural(n, 'la', 'las')} ve o pasan de 100).`,
    }),
  ];
}

/** El aviso de que las cifras de costo no se dan a quien no tiene el permiso de costos o no ve todas las localidades. */
export const avisoDeCifrasReservadas = (): HallazgoDeCierre =>
  aviso(
    'cifras_de_costo_reservadas',
    'Las cifras de costo las revisa quien tenga permiso de costos y vea todas las localidades.',
    null,
  );

const totalDe = (saldos: readonly SaldoDeCultivos[], rol: string): number =>
  saldos.filter((saldo) => saldo.rol === rol).reduce((suma, saldo) => suma + saldo.montoCentavos, 0);

const cifraDeMonto = (clave: string, etiqueta: string, centavos: number): CifraDelCuadre => ({
  clave,
  etiqueta,
  tipo: 'monto',
  valor: deCentavos(centavos),
  registro: null,
});

/** El total que Contabilidad recibirá en la apertura, por rol: toda la empresa, las mismas cifras que recibe ella. */
export function cifrasDeCarga(saldos: readonly SaldoDeCultivos[]): CifraDelCuadre[] {
  return [
    cifraDeMonto('total_cultivos_en_proceso', 'Cultivo en proceso al corte', totalDe(saldos, 'cultivos_en_proceso')),
    cifraDeMonto(
      'total_plantaciones_en_formacion',
      'Plantaciones en formación al corte',
      totalDe(saldos, 'plantaciones_en_formacion'),
    ),
    cifraDeMonto(
      'total_bolsa_comun',
      'Bolsa común por distribuir al corte',
      totalDe(saldos, 'costos_agricolas_por_distribuir'),
    ),
  ];
}
